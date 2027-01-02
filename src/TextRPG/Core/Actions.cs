/// <summary>
/// Acciones del juego (Desktop). Delega la lógica de dominio en GameActions
/// y se encarga solo de la interacción con el renderer y menús (UI Desktop).
/// </summary>

using TextRPG.Core.Constants;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using TextRPG.Core.Engine;
using TextRPG.Rendering;
using TextRPG.Screens;

namespace TextRPG.Core;

/// <summary>Acciones del juego (Desktop): puente entre GameActions (dominio) y la UI Raylib.
public static class Actions
{
    public static void CreatePlayer(GameRenderer r, ref GameState? gs, ref Location? loc, string name, CharacterClass cls)
    {
        gs = GameActions.CreatePlayer(name, cls);
        loc = gs.CurrentLocation;
        r.SetPlayer(gs.Player);
        r.SetLocation(gs.CurrentLocationId, loc.Name, loc.Description);
        r.AddMsg(Loc.F("Bienvenido a Valdumbra, {0}. Tu leyenda comienza...", gs.Player.Name));
        r.AddMsg(Loc.F("Te encuentras en la {0}.", loc.Name));
        r.AddMsg(Loc.F("Semilla de la partida: {0}.", gs.Seed));
        r.ShowGame();
        Menus.ShowMain(r, gs.Player, loc);
    }

    public static void StartCombat(GameRenderer r, GameState gs, ref Enemy? enemy, CombatEngine combat)
    {
        enemy = Enemy.Random(gs.Player.Level);
        gs.TotalBattles++;
        r.CombatRound = 0;
        r.ClearMsgs();
        r.UpdateState(gs.Player, enemy);
        r.AddMsg(Loc.T("Te adentras en la oscuridad..."));
        r.AddMsg(Loc.F("¡{0} surge de las sombras!", enemy.Name));
        Menus.ShowCombat(r, enemy);
    }

    /// <summary>Inicia combate de MAZMORRA. El enemigo viene dado por el piso y la sala actuales.</summary>
    public static void StartDungeonCombat(GameRenderer r, GameState gs, ref Enemy? enemy, CombatEngine combat)
    {
        enemy = GameActions.CreateDungeonEnemy(gs);
        gs.TotalBattles++;
        r.CombatRound = 0;
        r.ClearMsgs();
        r.UpdateState(gs.Player, enemy);
        r.AddMsg(Loc.F("PISO {0} — {1}", gs.DungeonFloor, GameActions.GetDungeonFloorName(gs.DungeonFloor)));
        r.AddMsg(Loc.F("Antorcha: {0}/{1} · Sala: {2}", gs.DungeonTorch, GameConstants.MaxTorch, GameActions.GetRoomName(gs.DungeonRoom)));
        if (gs.Player.IsInDarkness)
            r.AddMsg(Loc.T("La antorcha se ha apagado: luchas a oscuras (-25% de daño)."));
        r.AddMsg(Loc.F("¡{0} te cierra el paso!", enemy.Name));
        if (enemy.Behavior != EnemyBehavior.Normal)
            r.AddMsg(Loc.F("Alerta: {0}", GetBehaviorDescription(enemy.Behavior)));
        Menus.ShowCombat(r, enemy);
    }

    /// <summary>Ejecuta una acción de combate (ataque normal, fuerte, defensa, habilidad, poción).</summary>
    public static bool ExecuteAction(GameRenderer r, GameState gs, ref Enemy? enemy, CombatEngine combat, PlayerAction action)
    {
        if (gs.Player == null || enemy == null) return false;

        if (action == PlayerAction.UsePotion)
        {
            var (used, msg, _) = GameActions.UsePotion(gs.Player);
            r.AddMsg(msg);
            r.UpdateState(gs.Player, null);
            Menus.ShowCombat(r, enemy);
            return false; // No termina el combate
        }

        if (action == PlayerAction.Flee)
        {
            r.AddMsg(Loc.T("Huyes del combate!"));
            enemy = null;
            r.ClearEnemy();
            r.ClearStatusEffects(gs);
            return false;
        }

        var round = combat.SimulateRound(gs.Player, enemy, action);
        combat.ApplyRound(gs.Player, enemy, round);
        r.CombatRound++;
        r.PlayAtk(round);
        r.UpdateState(gs.Player, enemy);

        //  Mensajes de la ronda 
        string actionName = action switch
        {
            PlayerAction.HeavyAttack => Loc.T("Ataque Fuerte"),
            PlayerAction.Defend => Loc.T("Defensa"),
            PlayerAction.ClassSkill when round.WasClassSkill => round.SkillName,
            _ => Loc.T("Ataque")
        };

        // Mensaje de comportamiento del enemigo
        if (!string.IsNullOrEmpty(round.BehaviorMessage))
            r.AddMsg(round.BehaviorMessage);

        // Daño de veneno
        if (round.PoisonDamage > 0)
            r.AddMsg(Loc.F("El veneno te hace {0} de daño. ({1} turnos restantes)", round.PoisonDamage, gs.Player.PoisonTurnsRemaining));

        // Resultado del ataque del jugador
        if (round.EnemyDodged)
            r.AddMsg(Loc.F("{0} esquiva tu {1}!", enemy.Name, actionName));
        else if (round.IgnoredShield)
            r.AddMsg((round.IsCritical ? Loc.T("¡GOLPE CRÍTICO! ") : "") + Loc.F("{0} perfora la defensa: {1} de daño a {2}.", actionName, round.PlayerDamage, enemy.Name));
        else if (round.ShieldActive)
            r.AddMsg(Loc.F("{0} golpea el escudo! Daño reducido: {1}", actionName, round.PlayerDamage));
        else if (round.IsCritical)
            r.AddMsg(Loc.F("¡GOLPE CRÍTICO! Infliges {0} de daño.", round.PlayerDamage));
        else
            r.AddMsg(Loc.F("{0} causa {1} de daño a {2}.", actionName, round.PlayerDamage, enemy.Name));

        // Contraataque del enemigo (si sigue vivo)
        if (enemy.IsAlive && round.EnemyStunned)
        {
            r.AddMsg(Loc.F("{0} queda aturdido y pierde su turno.", enemy.Name));
        }
        else if (enemy.IsAlive && !round.PlayerDodged && round.EnemyDamage > 0)
        {
            string hitDesc = round.PlayerDefended ? Loc.T(" (mitigado por defensa)") : "";
            r.AddMsg(Loc.F("{0} te golpea por {1}{2}.", enemy.Name, round.EnemyDamage, hitDesc));
        }
        else if (enemy.IsAlive && round.PlayerDodged)
        {
            r.AddMsg(Loc.F("Esquivas el ataque de {0}!", enemy.Name));
        }

        // Efecto de enemigo enfurecido
        if (round.EnemyIsEnraged)
            r.AddMsg(Loc.F("¡{0} está ENFURECIDO! Su poder aumenta!", enemy.Name));

        //  Verificar resultados 
        if (!enemy.IsAlive)
        {
            AnnounceVictory(r, gs, enemy);
            return true;
        }

        if (!gs.Player.IsAlive)
        {
            r.AddMsg(Loc.T("Has caído en combate..."));
            r.ClearMenu();
            return false;
        }

        r.ClearMenu();
        Menus.ShowCombat(r, enemy);
        return false;
    }

    /// <summary>Usa un objeto de combate (bomba o antídoto). Devuelve true si el enemigo cae.</summary>
    public static bool UseCombatItem(GameRenderer r, GameState gs, ref Enemy? enemy, string itemId)
    {
        if (gs.Player == null || enemy == null) return false;

        var result = GameActions.UseCombatItem(gs.Player, enemy, itemId);
        r.AddMsg(result.Message);
        if (!result.Used) return false;

        r.UpdateState(gs.Player, enemy);
        if (!enemy.IsAlive)
        {
            AnnounceVictory(r, gs, enemy);
            return true;
        }

        r.ClearMenu();
        Menus.ShowCombat(r, enemy);
        return false;
    }

    private static void AnnounceVictory(GameRenderer r, GameState gs, Enemy enemy)
    {
        var reward = GameActions.ResolveVictory(gs, enemy);

        r.AddMsg("");
        r.AddMsg(Loc.T("╔══ ¡VICTORIA! ══╗"));
        r.AddMsg(Loc.F("+{0} EXP  +{1} Oro", reward.ExpGained, reward.GoldGained));
        if (reward.Loot != null)
            r.AddMsg(Loc.F("Botín: {0} (añadido al inventario)", reward.Loot.Name));
        if (reward.QuestsCompleted != null)
            foreach (var quest in reward.QuestsCompleted)
                r.AddMsg(Loc.F("¡Misión completada! {0}: {1}", quest.Name, quest.Description));

        // Bonus por estar en mazmorra
        if (gs.IsInDungeon && gs.DungeonFloor == GameConstants.DungeonFloorCount)
        {
            r.AddMsg(Loc.T("╔══ ¡DERROTASTE AL DRAGÓN ANCESTRAL! ══╗"));
        }

        if (reward.LevelsGained > 0)
            r.AddMsg(Loc.F("¡SUBISTE AL NIVEL {0}!", gs.Player.Level));
        r.PlayVictory();
        r.UpdateState(gs.Player, null);
        r.ClearMenu();
    }

    public static void TravelTo(GameRenderer r, ref GameState gs, ref Location loc, string destId)
    {
        var msg = GameActions.TravelTo(gs, destId);
        loc = gs.CurrentLocation;
        r.SetLocation(gs.CurrentLocationId, loc.Name, loc.Description);
        r.AddMsg(msg);
        r.UpdateState(gs.Player, null);
        if (loc.IsDungeon)
            Menus.ShowDungeonEntrance(r, gs);
        else
            Menus.ShowMain(r, gs.Player, loc);
    }

    public static void Heal(GameRenderer r, Player p)
    {
        var result = GameActions.Heal(p);
        if (!result.Success) { r.AddMsg(result.Message); return; }
        r.AddMsg(result.Message);
        r.UpdateState(p, null);
    }

    public static void UsePotion(GameRenderer r, Player p)
    {
        var (used, msg, _) = GameActions.UsePotion(p);
        r.AddMsg(msg);
        r.UpdateState(p, null);
    }

    public static bool BuyItem(GameRenderer r, Player p, int idx)
    {
        var result = GameActions.BuyItem(p, idx);
        if (!result.Success && result.Item == null) return false; // idx inválido
        r.AddMsg(result.Message);
        r.UpdateState(p, null);
        return result.Success;
    }

    /// <summary>Vende un objeto del inventario (mitad de precio).</summary>
    public static bool SellItem(GameRenderer r, Player p, int index)
    {
        var result = GameActions.SellItem(p, index);
        r.AddMsg(result.Message);
        r.UpdateState(p, null);
        return result.Success;
    }

    /// <summary>Equipa el primer objeto equipable del inventario.</summary>
    public static bool EquipFirst(GameRenderer r, Player p)
    {
        int index = p.Inventory.FindIndex(i => Player.SlotFor(i.Type) != EquipmentSlot.None);
        if (index < 0)
        {
            r.AddMsg(Loc.T("No hay nada que equipar en el inventario."));
            return false;
        }
        var result = GameActions.EquipFromInventory(p, index);
        r.AddMsg(result.Message);
        r.UpdateState(p, null);
        return result.Success;
    }

    // ══════════════════════════════════════════════════
    //   ACCIONES DE MAZMORRA
    // ══════════════════════════════════════════════════

    public static void EnterDungeon(GameRenderer r, GameState gs)
    {
        GameActions.EnterDungeon(gs);
        r.ClearMsgs();
        r.AddMsg("╔═══════════════════════════════╗");
        r.AddMsg(Loc.T("║   TE ADENTRAS EN LA MAZMORRA  ║"));
        r.AddMsg(Loc.T("║   No hay vuelta atrás...       ║"));
        r.AddMsg("╚═══════════════════════════════╝");
        r.AddMsg(Loc.F("Antorcha inicial: {0}/{1}", gs.DungeonTorch, GameConstants.MaxTorch));
        r.PlayTravel("village", "dungeon");
        r.UpdateState(gs.Player, null);
    }

    public static void AdvanceDungeonFloor(GameRenderer r, GameState gs)
    {
        GameActions.AdvanceDungeonFloor(gs);
        r.ClearMsgs();
        r.AddMsg(Loc.F("Bajando al PISO {0}...", gs.DungeonFloor));
        r.AddMsg(GameActions.GetDungeonFloorName(gs.DungeonFloor));
        r.UpdateState(gs.Player, null);
    }

    public static void ExitDungeon(GameRenderer r, GameState gs, ref Location loc)
    {
        GameActions.ExitDungeon(gs);
        loc = gs.CurrentLocation;
        r.SetLocation(gs.CurrentLocationId, loc.Name, loc.Description);
        r.AddMsg(Loc.T("Escapas de la mazmorra, derrotado..."));
        r.UpdateState(gs.Player, null);
    }

    /// <summary>Resuelve la derrota del jugador: despierta en la aldea con el HP al máximo y
    /// pierde parte de su oro. Devuelve el mensaje para mostrarlo en el registro.</summary>
    public static string HandleDefeat(GameRenderer r, GameState gs, ref Location loc)
    {
        var outcome = GameActions.ResolveDefeat(gs);
        loc = gs.CurrentLocation;
        r.ClearEnemy();
        r.SetLocation(gs.CurrentLocationId, loc.Name, loc.Description);
        r.UpdateState(gs.Player, null);
        return outcome.Message;
    }

    /// <summary>Maneja la victoria sobre el jefe final.</summary>
    public static void WinGame(GameRenderer r, GameState gs)
    {
        var quests = GameActions.SetVictory(gs);
        r.ClearMsgs();
        r.AddMsg("╔══════════════════════════════════════╗");
        r.AddMsg(Loc.T("║   HAS VENCIDO AL DRAGÓN ANCESTRAL!   ║"));
        r.AddMsg(Loc.T("║   LA MAZMORRA HA SIDO PURIFICADA.    ║"));
        r.AddMsg("╚══════════════════════════════════════╝");
        r.AddMsg("");
        r.AddMsg(Loc.T("Estadísticas finales:"));
        r.AddMsg("  " + Loc.F("Nivel alcanzado: {0}", gs.Player.Level));
        r.AddMsg("  " + Loc.F("Batallas libradas: {0}", gs.TotalBattles));
        r.AddMsg("  " + Loc.F("Victorias: {0}", gs.TotalVictories));
        r.AddMsg("  " + Loc.F("Clase: {0}", gs.Player.Class));
        r.AddMsg("  " + Loc.F("Semilla: {0}", gs.Seed));
        foreach (var quest in quests)
            r.AddMsg("  " + Loc.F("¡Misión completada! {0}", quest.Name));
        r.AddMsg("");
        r.AddMsg(Loc.T("¡Gracias por jugar a Leyendas de Valdumbra!"));
        r.ClearMenu();
    }

    // ══════════════════════════════════════════════════
    //   HELPERS
    // ══════════════════════════════════════════════════

    private static string GetBehaviorDescription(EnemyBehavior behavior) => behavior switch
    {
        EnemyBehavior.Shielded  => Loc.T("Escudo mágico: reduce el daño los primeros 2 turnos"),
        EnemyBehavior.Venomous  => Loc.T("Ataque venenoso: aplica veneno que daña por turno"),
        EnemyBehavior.Berserker => Loc.T("Enfurece al 50% de HP: aumenta su ataque un 50%"),
        EnemyBehavior.Boss      => Loc.T("JEFE FINAL: carga energía 2 turnos y desata un ataque masivo"),
        _                       => ""
    };
}
