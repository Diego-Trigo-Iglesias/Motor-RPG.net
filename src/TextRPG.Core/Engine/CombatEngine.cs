using TextRPG.Core.Constants;
using TextRPG.Core.Models;

namespace TextRPG.Core.Engine;

public sealed class CombatEngine : ICombatEngine
{
    private readonly Random _rng;

    /// <param name="rng">Generador de azar; los tests pasan uno fijo para obtener rondas deterministas.</param>
    public CombatEngine(Random? rng = null) => _rng = rng ?? Random.Shared;

    //   SIMULACIÓN POR RONDA (nuevo: con PlayerAction)
    /// <summary>Simula una ronda completa aplicando la acción del jugador,
    /// el comportamiento del enemigo y los efectos de estado.</summary>
    public CombatRound SimulateRound(Player player, Enemy enemy, PlayerAction action)
    {
        //  1. Preparar estados 
        player.IsDefending = action == PlayerAction.Defend;
        bool isHeavy = action == PlayerAction.HeavyAttack;

        //  2. Calcular daño del jugador 
        var rawPlayerDamage = Math.Max(1, player.TotalAttack - enemy.Defense + _rng.Next(-2, 4));
        if (isHeavy)
            rawPlayerDamage = (int)(rawPlayerDamage * GameConstants.HeavyAttackMultiplier);
        if (player.IsDefending)
            rawPlayerDamage = (int)(rawPlayerDamage * GameConstants.DefendAttackReduction);

        // El crítico depende de la clase (el Mago tiene más probabilidad).
        var isCritical  = _rng.Next(100) < player.CritChance;
        var enemyDodge  = _rng.Next(100) < GameConstants.EnemyEvasionChance;
        // El Ataque Fuerte abre la guardia: ese turno no se puede esquivar el contraataque.
        var playerDodge = !isHeavy && _rng.Next(100) < player.EvasionChance;

        // Aplicar defensa del enemigo (escudo)
        int playerDamage = enemyDodge ? 0 : (isCritical ? (int)(rawPlayerDamage * GameConstants.CritMultiplier) : rawPlayerDamage);
        playerDamage = enemy.ApplyDefense(playerDamage);

        //  3. Calcular daño del enemigo 
        var rawEnemyDamage = Math.Max(1, enemy.Attack - player.TotalDefense + _rng.Next(-2, 4));

        // Aplicar ofensa del enemigo (berserker, boss charge)
        rawEnemyDamage = enemy.ApplyOffense(rawEnemyDamage);

        // Aplicar defensa del jugador
        if (player.IsDefending)
            rawEnemyDamage = (int)(rawEnemyDamage * GameConstants.DefendDamageReduction);

        int enemyDamage = playerDodge ? 0 : rawEnemyDamage;

        //  4. Veneno del enemigo (Venomous) 
        enemy.AppliedPoisonThisTurn = false;
        if (enemy.Behavior == EnemyBehavior.Venomous && !playerDodge)
        {
            player.PoisonTurnsRemaining = GameConstants.PoisonDuration;
            player.PoisonDamagePerTurn = GameConstants.PoisonDamagePerTurn;
            enemy.AppliedPoisonThisTurn = true;
        }

        //  5. Avanzar estado del enemigo 
        // El mensaje y el resultado describen el golpe de ESTA ronda: usan el contador previo.
        // enemy.BossChargeCounter ya avanzado indica a la UI lo que hará en la siguiente.
        int bossCharge = enemy.BossChargeCounter;
        enemy.AdvanceBossCharge();

        //  6. Verificar enfurecimiento 
        // (se verifica ANTES de aplicar daño para que el mensaje aparezca este turno)
        enemy.CheckEnrage();

        //  7. Veneno activo del jugador (daño por turno) 
        int poisonDamage = player.ApplyPoisonDamage();

        //  8. Construir mensaje de comportamiento 
        string behaviorMsg = BuildBehaviorMessage(enemy, bossCharge);

        //  9. Icono de comportamiento 
        string behaviorIcon = GetBehaviorIcon(enemy);

        return new CombatRound(
            PlayerDamage: playerDamage,
            EnemyDamage: enemyDamage,
            PlayerDodged: playerDodge,
            EnemyDodged: enemyDodge,
            IsCritical: isCritical,
            PoisonDamage: poisonDamage,
            ShieldActive: enemy.Behavior == EnemyBehavior.Shielded && enemy.ShieldTurns > 0,
            BossChargeCounter: enemy.Behavior == EnemyBehavior.Boss ? bossCharge : 0,
            BossIsUnleashing: enemy.Behavior == EnemyBehavior.Boss && bossCharge == 0,
            BehaviorMessage: behaviorMsg
        )
        {
            PlayerDefended = player.IsDefending,
            WasHeavyAttack = isHeavy,
            EnemyIsEnraged = enemy.IsEnraged,
            EnemyBehaviorIcon = behaviorIcon
        };
    }

    // ══════════════════════════════════════════════════
    //   APLICAR RONDA
    // ══════════════════════════════════════════════════

    public void ApplyRound(Player player, Enemy enemy, CombatRound round)
    {
        enemy.CurrentHp -= round.PlayerDamage;
        if (enemy.CurrentHp < 0) enemy.CurrentHp = 0;

        // Un enemigo que cae con este golpe no llega a contraatacar.
        if (enemy.CurrentHp > 0)
        {
            player.CurrentHp -= round.EnemyDamage;
            if (player.CurrentHp < 0) player.CurrentHp = 0;
        }
    }

    // ══════════════════════════════════════════════════
    //   SIMULACIÓN COMPLETA (usada en los tests)
    // ══════════════════════════════════════════════════

    public CombatResult SimulateFull(Player player, Enemy enemy)
    {
        int rounds = 0;
        while (player.IsAlive && enemy.IsAlive)
        {
            var round = SimulateRound(player, enemy, PlayerAction.Attack);
            ApplyRound(player, enemy, round);
            rounds++;
            if (rounds > GameConstants.MaxCombatRounds)
                return new CombatResult(false, 0, 0, rounds);
        }

        return player.IsAlive
            ? new CombatResult(true,  enemy.ExpReward,  enemy.GoldReward,  rounds)
            : new CombatResult(false, enemy.ExpReward / 4, 0, rounds);
    }

    // ══════════════════════════════════════════════════
    //   HELPERS
    // ══════════════════════════════════════════════════

    private static string BuildBehaviorMessage(Enemy enemy, int bossCharge)
    {
        if (enemy.Behavior == EnemyBehavior.Shielded && enemy.ShieldTurns > 0)
            return enemy.ShieldTurns == 2
                ? "El escudo del enemigo brilla con energía oscura..."
                : "El escudo del enemigo comienza a agrietarse...";

        if (enemy.Behavior == EnemyBehavior.Venomous && enemy.AppliedPoisonThisTurn)
            return "El veneno corre por tus venas! (-" + GameConstants.PoisonDamagePerTurn + " HP por " + GameConstants.PoisonDuration + " turnos)";

        if (enemy.Behavior == EnemyBehavior.Berserker && enemy.IsEnraged)
            return "╔══ EL BERSERKER ENFURECE! ══╗";

        // La furia del jefe la anuncia la UI con CombatRound.EnemyIsEnraged.
        if (enemy.Behavior == EnemyBehavior.Boss)
            return bossCharge switch
            {
                2 => "El Dragón Ancestral comienza a cargar su aliento...",
                1 => "El Dragón acumula energía...  PREPARA TU DEFENSA!",
                _ => "╔══ ¡¡ALIENTO DE DRAGÓN ANCESTRAL!! ══╗"
            };

        return "";
    }

    private static string GetBehaviorIcon(Enemy enemy) => enemy.Behavior switch
    {
        EnemyBehavior.Shielded  => "🛡",
        EnemyBehavior.Venomous  => "☠",
        EnemyBehavior.Berserker => "⚡",
        EnemyBehavior.Boss      => "👑",
        _                       => ""
    };
}
