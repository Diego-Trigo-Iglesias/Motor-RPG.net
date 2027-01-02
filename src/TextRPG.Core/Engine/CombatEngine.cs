using TextRPG.Core.Constants;
using TextRPG.Core.Enums;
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

        // Habilidad de clase: si no quedan usos, el intento cuenta como ataque normal.
        bool wantsSkill = action == PlayerAction.ClassSkill;
        bool usesSkill = wantsSkill && player.SkillUsesRemaining > 0;
        if (wantsSkill && !usesSkill)
            action = PlayerAction.Attack;
        if (usesSkill)
            player.SkillUsesRemaining--;

        //  2. Calcular daño del jugador 
        var rawPlayerDamage = Math.Max(1, player.TotalAttack - enemy.Defense + _rng.Next(-2, 4));
        if (isHeavy)
            rawPlayerDamage = (int)(rawPlayerDamage * GameConstants.HeavyAttackMultiplier);
        if (player.IsDefending)
            rawPlayerDamage = (int)(rawPlayerDamage * GameConstants.DefendAttackReduction);

        // Tiradas en el mismo orden que antes para que el azar siga siendo reproducible.
        var isCritical  = _rng.Next(100) < player.CritChance;
        var enemyDodge  = _rng.Next(100) < GameConstants.EnemyEvasionChance;
        // El Ataque Fuerte abre la guardia: ese turno no se puede esquivar el contraataque.
        var playerDodge = !isHeavy && _rng.Next(100) < player.EvasionChance;

        int playerDamage;
        bool enemyStunned = false;
        bool ignoredShield = false;
        string skillName = "";

        if (usesSkill)
        {
            skillName = player.SkillName;
            enemyDodge = false; // las habilidades siempre conectan

            if (player.Class == CharacterClass.Mage)
            {
                // Misil arcano: daño fijo que ignora defensa, escudo, esquiva y crítico.
                int fixedDamage = player.TotalAttack + GameConstants.MageSkillBonusDamage;
                playerDamage = ApplyDarkness(fixedDamage, player);
                isCritical = false;
                ignoredShield = true;
            }
            else if (player.Class == CharacterClass.Rogue)
            {
                // Puñalada trapera: crítico garantizado que ignora escudo y defensa del enemigo.
                isCritical = true;
                playerDamage = (int)(ApplyDarkness(rawPlayerDamage, player) * GameConstants.CritMultiplier);
                ignoredShield = true;
            }
            else
            {
                // Embestida: golpe seguro sin crítico que aturde al enemigo un turno.
                // Pasa por el escudo como cualquier golpe: el registro ya decía «daño reducido».
                isCritical = false;
                playerDamage = enemy.ApplyDefense(ApplyDarkness(rawPlayerDamage, player));
                enemyStunned = true;
            }
        }
        else
        {
            int baseDamage = ApplyDarkness(rawPlayerDamage, player);
            playerDamage = enemyDodge ? 0 : (isCritical ? (int)(baseDamage * GameConstants.CritMultiplier) : baseDamage);
            playerDamage = enemy.ApplyDefense(playerDamage);
        }

        //  3. Calcular daño del enemigo 
        // La furia se comprueba antes de golpear: un enemigo que ya empieza la ronda bajo el umbral
        // (p. ej. tras una bomba) pega enfurecido en esta, no en la siguiente.
        enemy.CheckEnrage();
        var rawEnemyDamage = Math.Max(1, enemy.Attack - player.TotalDefense + _rng.Next(-2, 4));

        // Aplicar ofensa del enemigo (berserker, boss charge)
        rawEnemyDamage = enemy.ApplyOffense(rawEnemyDamage);

        // Aplicar defensa del jugador
        if (player.IsDefending)
            rawEnemyDamage = (int)(rawEnemyDamage * GameConstants.DefendDamageReduction);

        int enemyDamage = enemyStunned ? 0 : (playerDodge ? 0 : rawEnemyDamage);

        //  4. Veneno del enemigo (Venomous) 
        // Un enemigo que cae con este golpe no llega a morder (misma regla que en ApplyRound).
        bool enemyFalls = enemy.CurrentHp - playerDamage <= 0;
        enemy.AppliedPoisonThisTurn = false;
        if (enemy.Behavior == EnemyBehavior.Venomous && !playerDodge && !enemyStunned && !enemyFalls)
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

        //  6. Veneno activo del jugador (daño por turno)
        int poisonDamage = player.ApplyPoisonDamage();

        //  7. Construir mensaje de comportamiento 
        string behaviorMsg = BuildBehaviorMessage(enemy, bossCharge);

        //  8. Icono de comportamiento 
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
            EnemyBehaviorIcon = behaviorIcon,
            WasClassSkill = usesSkill,
            SkillName = skillName,
            EnemyStunned = enemyStunned,
            IgnoredShield = ignoredShield
        };
    }

    private static int ApplyDarkness(int damage, Player player) =>
        player.IsInDarkness
            ? Math.Max(1, (int)(damage * GameConstants.DarknessAttackMultiplier))
            : damage;

    // ══════════════════════════════════════════════════
    //   APLICAR RONDA
    // ══════════════════════════════════════════════════

    public void ApplyRound(Player player, Enemy enemy, CombatRound round)
    {
        enemy.CurrentHp -= round.PlayerDamage;
        if (enemy.CurrentHp < 0) enemy.CurrentHp = 0;
        // Con el daño ya aplicado: así la furia y su aviso de intención valen desde la ronda siguiente.
        enemy.CheckEnrage();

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
                ? Loc.T("El escudo del enemigo brilla con energía oscura...")
                : Loc.T("El escudo del enemigo comienza a agrietarse...");

        if (enemy.Behavior == EnemyBehavior.Venomous && enemy.AppliedPoisonThisTurn)
            return Loc.F("El veneno corre por tus venas! (-{0} HP por {1} turnos)", GameConstants.PoisonDamagePerTurn, GameConstants.PoisonDuration);

        if (enemy.Behavior == EnemyBehavior.Berserker && enemy.IsEnraged)
            return Loc.T("╔══ EL BERSERKER ENFURECE! ══╗");

        // La furia del jefe la anuncia la UI con CombatRound.EnemyIsEnraged.
        if (enemy.Behavior == EnemyBehavior.Boss)
            return bossCharge switch
            {
                2 => Loc.T("El Dragón Ancestral comienza a cargar su aliento..."),
                1 => Loc.T("El Dragón acumula energía...  PREPARA TU DEFENSA!"),
                _ => Loc.T("╔══ ¡¡ALIENTO DE DRAGÓN ANCESTRAL!! ══╗")
            };

        return "";
    }

    private static string GetBehaviorIcon(Enemy enemy) => enemy.Behavior switch
    {
        EnemyBehavior.Shielded  => "shield",
        EnemyBehavior.Venomous  => "skull",
        EnemyBehavior.Berserker => "bolt",
        EnemyBehavior.Boss      => "crown",
        _                       => "sword"
    };
}
