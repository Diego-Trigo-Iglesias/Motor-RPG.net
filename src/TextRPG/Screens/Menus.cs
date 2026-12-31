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
        r.AddMsg("TEXTRPG");
        r.AddMsg("RPG de Texto Premium");
        r.AddMsg("");
        r.AddMsg("[ENTER] Comenzar");
    }

    public static void ShowCreate(GameRenderer r)
    {
        r.ClearMsgs();
        r.AddMsg("Elige tu clase:");
        r.AddMsg("[1] Guerrero - Tanque y resistencia · Embestida (aturde)");
        r.AddMsg("[2] Mago - Alto daño, frágil · Misil arcano (ignora escudo)");
        r.AddMsg("[3] Pícaro - Equilibrado, evasión · Puñalada trapera (crítico)");
    }

    public static void ShowMain(GameRenderer r, Player? p, Location? loc)
    {
        r.ClearMsgs();
        r.AddMsg("¿Qué haces, " + (p?.Name ?? "Héroe") + "?");
        var opts = new System.Collections.Generic.List<string>();
        if (loc?.HasEnemies ?? false) opts.Add("[1] Explorar (buscar enemigos)");
        opts.Add("[2] Viajar a otro lugar");
        if (loc?.HasShop ?? false) opts.Add("[3] Tienda");
        if (loc?.HasHealer ?? false) opts.Add("[4] Curandero (" + GameConstants.HealCost + " oro)");
        opts.Add("[5] Inventario y stats");
        if (p != null && GameActions.HasUsablePotion(p))
            opts.Add("[6] Usar poción (" + GameActions.PotionCount(p) + " en inventario)");
        opts.Add("[S] Guardar partida");
        opts.Add("[L] Cargar partida");
        r.SetMenu(opts.ToArray());
    }

    /// <summary>Menú de combate con acciones tácticas, habilidad de clase y objetos.</summary>
    public static void ShowCombat(GameRenderer r, Enemy? enemy = null)
    {
        // El registro no se limpia aquí: conserva el resultado de la ronda anterior.
        r.AddMsg("Ronda " + (r.CombatRound + 1) + " — ¿Qué haces?");
        if (enemy != null)
            r.AddMsg(enemy.Name + ": " + Math.Max(0, enemy.CurrentHp) + "/" + enemy.MaxHp + " HP · Intención: " + enemy.IntentText);

        var player = r.GetPlayer();
        if (player != null && player.IsInDarkness)
            r.AddMsg("Antorcha apagada: luchas a oscuras (-25% de daño).");
        r.AddMsg("");

        var opts = new System.Collections.Generic.List<string>
        {
            "[1] Atacar",
            "[2] Ataque fuerte (1.5x daño, sin esquiva)",
            "[3] Defender (-50% daño recibido, -50% daño infligido)",
        };

        if (player != null && player.SkillUsesRemaining > 0)
            opts.Add("[4] " + player.SkillName + " (" + player.SkillDescription + ")");
        if (player != null && GameActions.HasUsablePotion(player))
            opts.Add("[5] Usar poción (" + GameActions.PotionCount(player) + " disp.)");
        if (player != null && GameActions.HasCombatItem(player, "bomb"))
            opts.Add("[6] Lanzar bomba (" + GameActions.ItemCount(player, "bomb") + " disp.)");
        if (player != null && player.PoisonTurnsRemaining > 0 && GameActions.HasCombatItem(player, "antidote"))
            opts.Add("[7] Antídoto (cura el veneno)");
        opts.Add("[8] Huir");

        r.SetMenu(opts.ToArray());
    }

    public static void ShowTravel(GameRenderer r, GameState? gs)
    {
        r.ClearMsgs();
        r.AddMsg("¿A dónde viajas?");
        r.AddMsg("");
        var dests = World.Locations.Where(l => l.Id != gs?.CurrentLocationId).ToList();
        var opts = new System.Collections.Generic.List<string>();
        for (int i = 0; i < dests.Count; i++)
        {
            string marker = dests[i].IsDungeon ? " ⚠ MAZMORRA" : "";
            opts.Add("[" + (i + 1) + "] " + dests[i].Name + marker);
        }
        opts.Add("[B] Volver");
        r.SetMenu(opts.ToArray());
    }

    public static void ShowShop(GameRenderer r, int gold, Player? p = null)
    {
        r.ClearMsgs();
        r.AddMsg("TIENDA — Oro: " + gold);
        r.AddMsg("");
        if (p != null && p.Inventory.Count > 0)
        {
            var item = p.Inventory[0];
            int price = Math.Max(1, (int)(item.Price * GameConstants.SellPriceFraction));
            r.AddMsg("[V] Vender " + item.Name + " (+" + price + " oro)");
            r.AddMsg("");
        }
        r.SetMenu(ShopCatalog.MenuOptions());
    }

    public static void ShowInventory(GameRenderer r, Player p, GameState? gs)
    {
        r.ClearMsgs();
        r.AddMsg("=== " + p.Name + " ===");
        r.AddMsg("Clase: " + p.Class + " | Nivel: " + p.Level);
        r.AddMsg("HP: " + p.CurrentHp + "/" + p.MaxHp);
        r.AddMsg("ATK: " + p.TotalAttack + " (base " + p.Attack + ") | DEF: " + p.TotalDefense + " (base " + p.Defense + ")");
        r.AddMsg("Oro: " + p.Gold + " | EXP: " + p.Experience + "/" + p.ExperienceToNextLevel);
        r.AddMsg("Habilidad: " + p.SkillName + " (" + p.SkillUsesRemaining + " uso por combate)");
        if (gs != null)
        {
            r.AddMsg("Victorias: " + gs.TotalVictories + "/" + gs.TotalBattles + " | Semilla: " + gs.Seed + (gs.IsDailyChallenge ? " (reto diario)" : ""));
            r.AddMsg("Misiones completadas: " + p.CompletedQuests.Count + "/" + QuestCatalog.All.Length);
        }

        // Estado de mazmorra
        if (gs != null && gs.HasWon)
            r.AddMsg("[VERDE] ¡HAS COMPLETADO EL JUEGO! [/]");
        else if (gs != null && gs.IsInDungeon)
            r.AddMsg("[ROJO] EN MAZMORRA — Piso " + gs.DungeonFloor + " | Antorcha: " + gs.DungeonTorch + "/" + GameConstants.MaxTorch + " | Sala: " + GameActions.GetRoomName(gs.DungeonRoom) + " [/]");

        // Equipado
        var eq = p.GetEquippedItems();
        if (eq.Count > 0)
        {
            r.AddMsg("[EQUIPADO]");
            foreach (var item in eq)
                r.AddMsg(" * " + item.ToDetailString());
        }
        if (p.Inventory.Count > 0)
        {
            r.AddMsg("Objetos:");
            foreach (var item in p.Inventory)
                r.AddMsg(" * " + item.ToDetailString());
        }
        r.AddMsg("");
        r.AddMsg("Misiones:");
        foreach (var quest in QuestCatalog.All)
            r.AddMsg((p.CompletedQuests.Contains(quest.Id) ? " ✓ " : " ○ ") + quest.Name + " — " + quest.Description);
        r.AddMsg("");

        bool hasEquippable = p.Inventory.Any(i => Player.SlotFor(i.Type) != EquipmentSlot.None);
        if (GameActions.HasUsablePotion(p) && hasEquippable)
            r.AddMsg("[U] Usar poción  [E] Equipar objeto  [ENTER] Volver");
        else if (GameActions.HasUsablePotion(p))
            r.AddMsg("[U] Usar poción  [ENTER] Volver");
        else if (hasEquippable)
            r.AddMsg("[E] Equipar objeto  [ENTER] Volver");
        else
            r.AddMsg("[ENTER] Volver");
        r.ClearMenu();
    }

    public static void ShowSave(GameRenderer r, string[] slots, string msg)
    {
        r.ClearMsgs();
        r.AddMsg("GUARDAR PARTIDA");
        r.AddMsg("");
        if (!string.IsNullOrEmpty(msg)) r.AddMsg("[verde]" + msg + "[/]");
        r.AddMsg("Elige un slot de guardado:");
        r.AddMsg("");
        r.SetMenu(slots);
    }

    public static void ShowLoad(GameRenderer r, string[] slots, string msg)
    {
        r.ClearMsgs();
        r.AddMsg("CARGAR PARTIDA");
        r.AddMsg("");
        if (!string.IsNullOrEmpty(msg)) r.AddMsg("[amarillo]" + msg + "[/]");
        r.AddMsg("Elige un slot para cargar:");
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
        r.AddMsg("  MAZMORRA PROFUNDA");
        r.AddMsg("  " + GameConstants.DungeonFloorCount + " pisos de oscuridad y muerte.");
        r.AddMsg("");
        r.AddMsg("  Antorcha inicial: " + GameConstants.MaxTorch + ".");
        r.AddMsg("  Cada combate gasta " + GameConstants.TorchPerCombat + " y cada piso " + GameConstants.TorchPerFloor + ".");
        r.AddMsg("  Si se apaga, luchas a oscuras (-25% de daño).");
        r.AddMsg("  Las salas de descanso recuperan HP y antorcha.");
        r.AddMsg("");
        r.AddMsg("  ⚠  ADVERTENCIA  ⚠");
        r.AddMsg("  Una vez dentro, NO podrás salir");
        r.AddMsg("  hasta vencer o morir.");
        r.AddMsg("");
        r.AddMsg("  ¿Estás preparado?");
        r.AddMsg("════════════════════════════════");
        r.SetMenu(["[1] Entrar a la mazmorra", "[2] Volver a prepararme"]);
    }

    /// <summary>Menú entre pisos: muestra recursos y las salas disponibles para el siguiente piso.</summary>
    public static void ShowDungeonFloorTransition(GameRenderer r, GameState gs)
    {
        var p = gs.Player;
        r.ClearMsgs();
        r.AddMsg("═══ PISO " + gs.DungeonFloor + " SUPERADO ═══");
        r.AddMsg("");
        r.AddMsg("Estado actual:");
        r.AddMsg("  HP: " + p.CurrentHp + "/" + p.MaxHp);
        r.AddMsg("  Pociones: " + GameActions.PotionCount(p));
        r.AddMsg("  Antorcha: " + gs.DungeonTorch + "/" + GameConstants.MaxTorch);
        r.AddMsg("  Oro: " + p.Gold);
        r.AddMsg("");

        int nextFloor = gs.DungeonFloor + 1;

        if (gs.DungeonFloor >= GameConstants.DungeonFloorCount)
        {
            r.AddMsg("╔══ LLEGASTE AL JEFE FINAL ══╗");
            r.AddMsg("El Dragón Ancestral te espera...");
            var bossOpts = new System.Collections.Generic.List<string> { "[1] Enfrentar al Dragón" };
            if (GameActions.HasUsablePotion(p))
                bossOpts.Add("[4] Usar poción (" + GameActions.PotionCount(p) + " disp.)");
            bossOpts.Add("[8] Huir de la mazmorra (pierdes progreso)");
            r.SetMenu(bossOpts.ToArray());
            return;
        }

        if (nextFloor >= GameConstants.DungeonFloorCount)
        {
            r.AddMsg("╔══ LLEGASTE AL JEFE FINAL ══╗");
            r.AddMsg("El Dragón Ancestral te espera en el piso " + GameConstants.DungeonFloorCount + "...");
            var bossOpts = new System.Collections.Generic.List<string> { "[1] Bajar al Trono del Dragón" };
            if (GameActions.HasUsablePotion(p))
                bossOpts.Add("[4] Usar poción (" + GameActions.PotionCount(p) + " disp.)");
            bossOpts.Add("[8] Huir de la mazmorra (pierdes progreso)");
            r.SetMenu(bossOpts.ToArray());
            return;
        }

        r.AddMsg("Próximo: PISO " + nextFloor + " — elige sala:");
        var choices = GameActions.GetDungeonRoomChoices(gs, nextFloor);
        var opts = new System.Collections.Generic.List<string>();
        for (int i = 0; i < choices.Length; i++)
            opts.Add("[" + (i + 1) + "] " + GameActions.GetRoomName(choices[i]) + " — " + GameActions.GetRoomDescription(choices[i]));
        if (GameActions.HasUsablePotion(p))
            opts.Add("[4] Usar poción (" + GameActions.PotionCount(p) + " disp.)");
        opts.Add("[8] Huir de la mazmorra (pierdes progreso)");
        if (p.CurrentHp < p.MaxHp / 2)
            r.AddMsg("[AMARILLO]⚠ Tu HP está bajo. Considera prepararte.[/]");
        r.SetMenu(opts.ToArray());
    }

    public static void ShowVictory(GameRenderer r, GameState gs)
    {
        r.ClearMsgs();
        r.AddMsg("╔═══════════════════════════════════╗");
        r.AddMsg("║                                   ║");
        r.AddMsg("║      ¡HAS GANADO EL JUEGO!        ║");
        r.AddMsg("║                                   ║");
        r.AddMsg("╚═══════════════════════════════════╝");
        r.AddMsg("");
        r.AddMsg("  " + gs.Player.Name + " ha purificado la Mazmorra Profunda.");
        r.AddMsg("");
        r.AddMsg("  Estadísticas finales:");
        r.AddMsg("  • Nivel: " + gs.Player.Level);
        r.AddMsg("  • Clase: " + gs.Player.Class);
        r.AddMsg("  • Batallas: " + gs.TotalBattles + " | Victorias: " + gs.TotalVictories);
        r.AddMsg("  • Oro acumulado: " + gs.Player.Gold);
        r.AddMsg("  • Misiones completadas: " + gs.Player.CompletedQuests.Count + "/" + QuestCatalog.All.Length);
        r.AddMsg("  • Semilla: " + gs.Seed);
        r.AddMsg("");
        r.AddMsg("[GRACIAS POR JUGAR!]");
        r.AddMsg("");
        r.SetMenu(["[ENTER] Volver al título"]);
    }
}
