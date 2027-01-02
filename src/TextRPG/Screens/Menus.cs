/// <summary>
/// Generación de menús de texto. Cada método recibe el GameRenderer y escribe en su log
/// los mensajes y opciones. Los menús son puramente texto - no contienen lógica de juego.
/// Separación de responsabilidades: Menus solo formatea texto, Actions ejecuta, Game coordina.
/// </summary>

using TextRPG.Core;
using TextRPG.Core.Constants;
using TextRPG.Core.Models;
using TextRPG.Core.Engine;
using TextRPG.Rendering;

namespace TextRPG.Screens;

/// <summary>Generación de menús de texto para todas las pantallas del juego.
public static class Menus
{
    public static void ShowTitle(GameRenderer r)
    {
        r.ClearMsgs();
        r.AddMsg(Loc.T("LEYENDAS DE VALDUMBRA"));
        r.AddMsg(Loc.T("Forja tu leyenda antes de que caiga la noche."));
        r.AddMsg("");
        r.AddMsg(Loc.T("[ENTER] Comenzar"));
    }

    public static void ShowCreate(GameRenderer r)
    {
        r.ClearMsgs();
        r.AddMsg(Loc.T("Elige tu clase:"));
        r.AddMsg(Loc.T("[1] Guerrero - Tanque y resistencia · Embestida (aturde)"));
        r.AddMsg(Loc.T("[2] Mago - Alto daño, frágil · Misil arcano (ignora escudo)"));
        r.AddMsg(Loc.T("[3] Pícaro - Equilibrado, evasión · Puñalada trapera (crítico)"));
    }

    public static void ShowMain(GameRenderer r, Player? p, Location? loc)
    {
        r.ClearMsgs();
        r.AddMsg(Loc.F("¿Qué haces, {0}?", p?.Name ?? Loc.T("Héroe")));
        var opts = new System.Collections.Generic.List<string>();
        if (loc?.HasEnemies ?? false) opts.Add(Loc.T("[1] Explorar (buscar enemigos)"));
        opts.Add(Loc.T("[2] Viajar a otro lugar"));
        if (loc?.HasShop ?? false) opts.Add(Loc.T("[3] Tienda"));
        if (loc?.HasHealer ?? false) opts.Add(Loc.F("[4] Curandero ({0} oro)", GameConstants.HealCost));
        opts.Add(Loc.T("[5] Inventario y stats"));
        if (p != null && GameActions.HasUsablePotion(p))
            opts.Add(Loc.F("[6] Usar poción ({0} en inventario)", GameActions.PotionCount(p)));
        opts.Add(Loc.T("[S] Guardar partida"));
        opts.Add(Loc.T("[L] Cargar partida"));
        r.SetMenu(opts.ToArray());
    }

    /// <summary>Menú de combate con acciones tácticas, habilidad de clase y objetos.</summary>
    public static void ShowCombat(GameRenderer r, Enemy? enemy = null)
    {
        // El registro no se limpia aquí: conserva el resultado de la ronda anterior.
        r.AddMsg(Loc.F("Ronda {0} — ¿Qué haces?", r.CombatRound + 1));
        if (enemy != null)
            r.AddMsg(Loc.F("{0}: {1}/{2} HP · Intención: {3}", enemy.Name, Math.Max(0, enemy.CurrentHp), enemy.MaxHp, enemy.IntentText));

        var player = r.GetPlayer();
        if (player != null && player.IsInDarkness)
            r.AddMsg(Loc.T("Antorcha apagada: luchas a oscuras (-25% de daño)."));
        r.AddMsg("");

        var opts = new System.Collections.Generic.List<string>
        {
            Loc.T("[1] Atacar"),
            Loc.T("[2] Ataque fuerte (1.5x daño, sin esquiva)"),
            Loc.T("[3] Defender (-50% daño recibido, -50% daño infligido)"),
        };

        if (player != null && player.SkillUsesRemaining > 0)
            opts.Add(Loc.F("[4] {0} ({1})", player.SkillName, player.SkillDescription));
        if (player != null && GameActions.HasUsablePotion(player))
            opts.Add(Loc.F("[5] Usar poción ({0} disp.)", GameActions.PotionCount(player)));
        if (player != null && GameActions.HasCombatItem(player, "bomb"))
            opts.Add(Loc.F("[6] Lanzar bomba ({0} disp.)", GameActions.ItemCount(player, "bomb")));
        if (player != null && player.PoisonTurnsRemaining > 0 && GameActions.HasCombatItem(player, "antidote"))
            opts.Add(Loc.T("[7] Antídoto (cura el veneno)"));
        opts.Add(Loc.T("[8] Huir"));

        r.SetMenu(opts.ToArray());
    }

    public static void ShowTravel(GameRenderer r, GameState? gs)
    {
        r.ClearMsgs();
        r.AddMsg(Loc.T("¿A dónde viajas?"));
        r.AddMsg("");
        var dests = World.Locations.Where(l => l.Id != gs?.CurrentLocationId).ToList();
        var opts = new System.Collections.Generic.List<string>();
        for (int i = 0; i < dests.Count; i++)
        {
            string marker = dests[i].IsDungeon ? Loc.T(" (MAZMORRA)") : "";
            opts.Add("[" + (i + 1) + "] " + dests[i].Name + marker);
        }
        opts.Add(Loc.T("[B] Volver"));
        r.SetMenu(opts.ToArray());
    }

    public static void ShowShop(GameRenderer r, int gold, Player? p = null)
    {
        r.ClearMsgs();
        r.AddMsg(Loc.F("TIENDA — Oro: {0}", gold));
        r.AddMsg("");
        if (p != null && p.Inventory.Count > 0)
        {
            var item = p.Inventory[0];
            int price = Math.Max(1, (int)(item.Price * GameConstants.SellPriceFraction));
            r.AddMsg(Loc.F("[V] Vender {0} (+{1} oro)", item.Name, price));
            r.AddMsg("");
        }
        r.SetMenu(ShopCatalog.MenuOptions());
    }

    public static void ShowInventory(GameRenderer r, Player p, GameState? gs)
    {
        r.ClearMsgs();
        r.AddMsg("=== " + p.Name + " ===");
        r.AddMsg(Loc.F("Clase: {0} | Nivel: {1}", p.Class, p.Level));
        r.AddMsg(Loc.F("HP: {0}/{1}", p.CurrentHp, p.MaxHp));
        r.AddMsg(Loc.F("ATK: {0} (base {1}) | DEF: {2} (base {3})", p.TotalAttack, p.Attack, p.TotalDefense, p.Defense));
        r.AddMsg(Loc.F("Oro: {0} | EXP: {1}/{2}", p.Gold, p.Experience, p.ExperienceToNextLevel));
        r.AddMsg(Loc.F("Habilidad: {0} ({1} uso por combate)", p.SkillName, p.SkillUsesRemaining));
        if (gs != null)
        {
            r.AddMsg(Loc.F("Victorias: {0}/{1} | Semilla: {2}", gs.TotalVictories, gs.TotalBattles, gs.Seed) + (gs.IsDailyChallenge ? Loc.T(" (reto diario)") : ""));
            r.AddMsg(Loc.F("Misiones completadas: {0}/{1}", p.CompletedQuests.Count, QuestCatalog.All.Length));
        }

        // Estado de mazmorra
        if (gs != null && gs.HasWon)
            r.AddMsg(Loc.T("[VERDE] ¡VALDUMBRA ESTÁ A SALVO! [/]"));
        else if (gs != null && gs.IsInDungeon)
            r.AddMsg(Loc.F("[ROJO] EN MAZMORRA — Piso {0} | Antorcha: {1}/{2} | Sala: {3} [/]", gs.DungeonFloor, gs.DungeonTorch, GameConstants.MaxTorch, GameActions.GetRoomName(gs.DungeonRoom)));

        // Equipado
        var eq = p.GetEquippedItems();
        if (eq.Count > 0)
        {
            r.AddMsg(Loc.T("[EQUIPADO]"));
            foreach (var item in eq)
                r.AddMsg(" * " + item.ToDetailString());
        }
        if (p.Inventory.Count > 0)
        {
            r.AddMsg(Loc.T("Objetos:"));
            foreach (var item in p.Inventory)
                r.AddMsg(" * " + item.ToDetailString());
        }
        r.AddMsg("");
        r.AddMsg(Loc.T("Misiones:"));
        foreach (var quest in QuestCatalog.All)
            r.AddMsg((p.CompletedQuests.Contains(quest.Id) ? "[X] " : "[ ] ") + quest.Name + " — " + quest.Description);
        r.AddMsg("");

        bool hasEquippable = p.Inventory.Any(i => Player.SlotFor(i.Type) != EquipmentSlot.None);
        if (GameActions.HasUsablePotion(p) && hasEquippable)
            r.AddMsg(Loc.T("[U] Usar poción  [E] Equipar objeto  [ENTER] Volver"));
        else if (GameActions.HasUsablePotion(p))
            r.AddMsg(Loc.T("[U] Usar poción  [ENTER] Volver"));
        else if (hasEquippable)
            r.AddMsg(Loc.T("[E] Equipar objeto  [ENTER] Volver"));
        else
            r.AddMsg(Loc.T("[ENTER] Volver"));
        r.ClearMenu();
    }

    public static void ShowSave(GameRenderer r, string[] slots, string msg)
    {
        r.ClearMsgs();
        r.AddMsg(Loc.T("GUARDAR PARTIDA"));
        r.AddMsg("");
        if (!string.IsNullOrEmpty(msg)) r.AddMsg("[verde]" + msg + "[/]");
        r.AddMsg(Loc.T("Elige un slot de guardado:"));
        r.AddMsg("");
        r.SetMenu(slots);
    }

    public static void ShowLoad(GameRenderer r, string[] slots, string msg)
    {
        r.ClearMsgs();
        r.AddMsg(Loc.T("CARGAR PARTIDA"));
        r.AddMsg("");
        if (!string.IsNullOrEmpty(msg)) r.AddMsg("[amarillo]" + msg + "[/]");
        r.AddMsg(Loc.T("Elige un slot para cargar:"));
        r.AddMsg("");
        r.SetMenu(slots);
    }

    // ══════════════════════════════════════════════════
    //   MENÚS DE MAZMORRA
    // ══════════════════════════════════════════════════

    public static void ShowDungeonEntrance(GameRenderer r, GameState gs)
    {
        r.ClearMsgs();
        r.AddMsg("════════════════════════════════");
        r.AddMsg("  " + Loc.T("MAZMORRA PROFUNDA"));
        r.AddMsg("  " + Loc.F("{0} pisos de oscuridad y muerte.", GameConstants.DungeonFloorCount));
        r.AddMsg("");
        r.AddMsg("  " + Loc.F("Antorcha inicial: {0}.", GameConstants.MaxTorch));
        r.AddMsg("  " + Loc.F("Cada combate gasta {0} y cada piso {1}.", GameConstants.TorchPerCombat, GameConstants.TorchPerFloor));
        r.AddMsg("  " + Loc.T("Si se apaga, luchas a oscuras (-25% de daño)."));
        r.AddMsg("  " + Loc.T("Las salas de descanso recuperan HP y antorcha."));
        r.AddMsg("");
        r.AddMsg("  " + Loc.T("ADVERTENCIA"));
        r.AddMsg("  " + Loc.T("Una vez dentro, NO podrás salir"));
        r.AddMsg("  " + Loc.T("hasta vencer o morir."));
        r.AddMsg("");
        r.AddMsg("  " + Loc.T("¿Estás preparado?"));
        r.AddMsg("════════════════════════════════");
        r.SetMenu([Loc.T("[1] Entrar a la mazmorra"), Loc.T("[2] Volver a prepararme")]);
    }

    /// <summary>Menú entre pisos: muestra recursos y las salas disponibles para el siguiente piso.</summary>
    public static void ShowDungeonFloorTransition(GameRenderer r, GameState gs)
    {
        var p = gs.Player;
        r.ClearMsgs();
        r.AddMsg(Loc.F("═══ PISO {0} SUPERADO ═══", gs.DungeonFloor));
        r.AddMsg("");
        r.AddMsg(Loc.T("Estado actual:"));
        r.AddMsg("  " + Loc.F("HP: {0}/{1}", p.CurrentHp, p.MaxHp));
        r.AddMsg("  " + Loc.F("Pociones: {0}", GameActions.PotionCount(p)));
        r.AddMsg("  " + Loc.F("Antorcha: {0}/{1}", gs.DungeonTorch, GameConstants.MaxTorch));
        r.AddMsg("  " + Loc.F("Oro: {0}", p.Gold));
        r.AddMsg("");

        int nextFloor = gs.DungeonFloor + 1;

        if (gs.DungeonFloor >= GameConstants.DungeonFloorCount)
        {
            r.AddMsg(Loc.T("╔══ LLEGASTE AL JEFE FINAL ══╗"));
            r.AddMsg(Loc.T("El Dragón Ancestral te espera..."));
            var bossOpts = new System.Collections.Generic.List<string> { Loc.T("[1] Enfrentar al Dragón") };
            if (GameActions.HasUsablePotion(p))
                bossOpts.Add(Loc.F("[4] Usar poción ({0} disp.)", GameActions.PotionCount(p)));
            bossOpts.Add(Loc.T("[8] Huir de la mazmorra (pierdes progreso)"));
            r.SetMenu(bossOpts.ToArray());
            return;
        }

        if (nextFloor >= GameConstants.DungeonFloorCount)
        {
            r.AddMsg(Loc.T("╔══ LLEGASTE AL JEFE FINAL ══╗"));
            r.AddMsg(Loc.F("El Dragón Ancestral te espera en el piso {0}...", GameConstants.DungeonFloorCount));
            var bossOpts = new System.Collections.Generic.List<string> { Loc.T("[1] Bajar al Trono del Dragón") };
            if (GameActions.HasUsablePotion(p))
                bossOpts.Add(Loc.F("[4] Usar poción ({0} disp.)", GameActions.PotionCount(p)));
            bossOpts.Add(Loc.T("[8] Huir de la mazmorra (pierdes progreso)"));
            r.SetMenu(bossOpts.ToArray());
            return;
        }

        r.AddMsg(Loc.F("Próximo: PISO {0} — elige sala:", nextFloor));
        var choices = GameActions.GetDungeonRoomChoices(gs, nextFloor);
        var opts = new System.Collections.Generic.List<string>();
        for (int i = 0; i < choices.Length; i++)
            opts.Add("[" + (i + 1) + "] " + GameActions.GetRoomName(choices[i]) + " — " + GameActions.GetRoomDescription(choices[i]));
        if (GameActions.HasUsablePotion(p))
            opts.Add(Loc.F("[4] Usar poción ({0} disp.)", GameActions.PotionCount(p)));
        opts.Add(Loc.T("[8] Huir de la mazmorra (pierdes progreso)"));
        if (p.CurrentHp < p.MaxHp / 2)
            r.AddMsg(Loc.T("[AMARILLO]Tu HP está bajo. Considera prepararte.[/]"));
        r.SetMenu(opts.ToArray());
    }

    public static void ShowVictory(GameRenderer r, GameState gs)
    {
        r.ClearMsgs();
        r.AddMsg("╔═══════════════════════════════════╗");
        r.AddMsg("║                                   ║");
        r.AddMsg(Loc.T("║   ¡EL ALBA VUELVE A VALDUMBRA!    ║"));
        r.AddMsg("║                                   ║");
        r.AddMsg("╚═══════════════════════════════════╝");
        r.AddMsg("");
        r.AddMsg("  " + Loc.F("{0} ha purificado la Mazmorra Profunda.", gs.Player.Name));
        r.AddMsg("");
        r.AddMsg("  " + Loc.T("Estadísticas finales:"));
        r.AddMsg("  • " + Loc.F("Nivel: {0}", gs.Player.Level));
        r.AddMsg("  • " + Loc.F("Clase: {0}", gs.Player.Class));
        r.AddMsg("  • " + Loc.F("Batallas: {0} | Victorias: {1}", gs.TotalBattles, gs.TotalVictories));
        r.AddMsg("  • " + Loc.F("Oro acumulado: {0}", gs.Player.Gold));
        r.AddMsg("  • " + Loc.F("Misiones completadas: {0}/{1}", gs.Player.CompletedQuests.Count, QuestCatalog.All.Length));
        r.AddMsg("  • " + Loc.F("Semilla: {0}", gs.Seed));
        r.AddMsg("");
        r.AddMsg(Loc.T("[GRACIAS POR JUGAR!]"));
        r.AddMsg("");
        r.SetMenu([Loc.T("[ENTER] Volver al título")]);
    }
}
