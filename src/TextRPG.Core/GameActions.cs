using TextRPG.Core.Constants;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;

namespace TextRPG.Core;

/// <summary>
/// Acciones de dominio puro — sin dependencias de UI.
/// Cada método modifica solo objetos de dominio y devuelve el resultado
/// para que la UI lo interprete. Usado por Desktop y Web por igual.
/// </summary>
public static class GameActions
{
    /// <summary>Intenta comprar un item de la tienda.</summary>
    public static BuyResult BuyItem(Player p, int idx)
    {
        if (idx < 0 || idx >= ShopCatalog.Items.Length)
            return new BuyResult(false, null, "Índice inválido.");

        var item = ShopCatalog.Items[idx];
        if (p.Gold < item.Price)
            return new BuyResult(false, item, "No tienes suficiente oro.");

        p.Gold -= item.Price;

        if (Player.SlotFor(item.Type) != EquipmentSlot.None)
        {
            p.Equip(item);
            return new BuyResult(true, item, "Has equipado: " + item.Name + ".");
        }

        p.Inventory.Add(item);
        return new BuyResult(true, item, "Has comprado: " + item.Name + " (en inventario).");
    }

    /// <summary>Intenta curar al jugador en el curandero.</summary>
    public static HealResult Heal(Player p)
    {
        if (p.Gold < GameConstants.HealCost)
            return new HealResult(false, "Necesitas " + GameConstants.HealCost + " oro.");

        p.Gold -= GameConstants.HealCost;
        p.Heal(p.MaxHp);
        return new HealResult(true, "HP completamente restaurado.");
    }

    /// <summary>Viaja a una localización. Ignora destinos inexistentes o el lugar actual.</summary>
    public static string TravelTo(GameState gs, string destId)
    {
        if (destId == gs.CurrentLocationId)
            return "Ya estás en " + gs.CurrentLocation.Name + ".";

        var dest = World.TryGet(destId);
        if (dest == null)
            return "Ese destino no existe.";

        gs.CurrentLocationId = destId;
        return "Viajando a " + dest.Name + "...";
    }

    /// <summary>Usa una poción del inventario si hay disponible.</summary>
    public static (bool Used, string Message, Item? Potion) UsePotion(Player p)
    {
        var potion = p.Inventory.FirstOrDefault(item => item.HealAmount > 0);
        if (potion == null)
            return (false, "No tienes pociones en el inventario.", null);

        p.Heal(potion.HealAmount);
        p.Inventory.Remove(potion);
        return (true, "Usaste " + potion.Name + "! +" + potion.HealAmount + " HP.", potion);
    }

    /// <summary>Indica si el jugador tiene al menos una poción usable.</summary>
    public static bool HasUsablePotion(Player p) => p.Inventory.Any(item => item.HealAmount > 0);

    /// <summary>Cantidad de pociones en el inventario.</summary>
    public static int PotionCount(Player p) => p.Inventory.Count(item => item.HealAmount > 0);

    /// <summary>Cantidad de objetos con ese id en el inventario.</summary>
    public static int ItemCount(Player p, string itemId) => p.Inventory.Count(item => item.Id == itemId);

    /// <summary>Indica si el jugador lleva ese objeto.</summary>
    public static bool HasCombatItem(Player p, string itemId) => p.Inventory.Any(item => item.Id == itemId);

    /// <summary>Usa un objeto de combate (bomba, antídoto o poción). No gasta turno de ataque.</summary>
    public static CombatItemResult UseCombatItem(Player p, Enemy enemy, string itemId)
    {
        var item = p.Inventory.FirstOrDefault(i => i.Id == itemId);
        if (item == null)
            return new CombatItemResult(false, "No tienes ese objeto.", 0);

        if (item.CuresPoison)
        {
            if (p.PoisonTurnsRemaining <= 0)
                return new CombatItemResult(false, "No estás envenenado: el antídoto no se gasta.", 0);
            p.Inventory.Remove(item);
            p.PoisonTurnsRemaining = 0;
            p.PoisonDamagePerTurn = 0;
            return new CombatItemResult(true, "Usas " + item.Name + ": el veneno desaparece.", 0);
        }

        if (item.DirectDamage > 0)
        {
            p.Inventory.Remove(item);
            enemy.CurrentHp = Math.Max(0, enemy.CurrentHp - item.DirectDamage);
            return new CombatItemResult(true, "Lanzas " + item.Name + ": " + item.DirectDamage + " de daño directo a " + enemy.Name + ".", item.DirectDamage);
        }

        if (item.HealAmount > 0)
        {
            p.Heal(item.HealAmount);
            p.Inventory.Remove(item);
            return new CombatItemResult(true, "Usas " + item.Name + ": +" + item.HealAmount + " HP.", 0);
        }

        return new CombatItemResult(false, item.Name + " no se puede usar en combate.", 0);
    }

    // ══════════════════════════════════════════════════
    //   TIENDA E INVENTARIO
    // ══════════════════════════════════════════════════

    /// <summary>Vende un objeto del inventario por la mitad de su precio (mínimo 1 de oro).</summary>
    public static SellResult SellItem(Player p, int index)
    {
        if (index < 0 || index >= p.Inventory.Count)
            return new SellResult(false, null, 0, "Índice inválido.");

        var item = p.Inventory[index];
        int price = Math.Max(1, (int)(item.Price * GameConstants.SellPriceFraction));
        p.Inventory.RemoveAt(index);
        p.Gold += price;
        return new SellResult(true, item, price, "Vendes " + item.Name + " por " + price + " oro.");
    }

    /// <summary>Equipa un objeto del inventario.</summary>
    public static EquipResult EquipFromInventory(Player p, int index)
    {
        if (index < 0 || index >= p.Inventory.Count)
            return new EquipResult(false, "Índice inválido.");

        var item = p.Inventory[index];
        if (Player.SlotFor(item.Type) == EquipmentSlot.None)
            return new EquipResult(false, item.Name + " no se puede equipar.");

        p.Equip(item);
        return new EquipResult(true, "Equipas " + item.Name + ".");
    }

    /// <summary>Desequipa la ranura indicada y devuelve el objeto al inventario.</summary>
    public static EquipResult UnequipSlot(Player p, EquipmentSlot slot)
    {
        Item? item = slot switch
        {
            EquipmentSlot.Weapon => p.EquippedWeapon,
            EquipmentSlot.Armor => p.EquippedArmor,
            EquipmentSlot.Amulet => p.EquippedAmulet,
            _ => null
        };
        if (item == null)
            return new EquipResult(false, "No hay nada equipado en esa ranura.");

        p.Unequip(slot);
        return new EquipResult(true, "Desequipas " + item.Name + ".");
    }

    // ══════════════════════════════════════════════════
    //   ACCIONES DE MAZMORRA
    // ══════════════════════════════════════════════════

    /// <summary>Entra a la mazmorra: resetea el progreso, llena la antorcha y establece piso 1.</summary>
    public static void EnterDungeon(GameState gs)
    {
        gs.ResetDungeon();
        gs.DungeonFloor = 1;
        gs.DungeonTorch = GameConstants.MaxTorch;
        gs.DungeonRoom = DungeonRoomType.Normal;
        if (gs.DungeonBestFloor < 1) gs.DungeonBestFloor = 1;
        gs.Player.ClearStatusEffects();
    }

    /// <summary>Avanza al siguiente piso de la mazmorra, consumiendo antorcha.
    /// Devuelve true si el jugador debe continuar, false si llegó al jefe (piso final).</summary>
    public static bool AdvanceDungeonFloor(GameState gs)
    {
        if (!gs.IsInDungeon) return false;

        if (gs.DungeonFloor >= GameConstants.DungeonFloorCount)
        {
            // Ya está en el jefe — no avanzar más
            return false;
        }

        gs.DungeonFloor++;
        gs.DungeonRoom = DungeonRoomType.Normal;
        gs.DungeonTorch = Math.Max(0, gs.DungeonTorch - GameConstants.TorchPerFloor);
        if (gs.DungeonFloor > gs.DungeonBestFloor)
            gs.DungeonBestFloor = gs.DungeonFloor;

        return gs.DungeonFloor < GameConstants.DungeonFloorCount;
    }

    /// <summary>Dos salas distintas y deterministas (según la semilla) para el piso indicado.
    /// Vacío en el piso 1 y en el piso del jefe.</summary>
    public static DungeonRoomType[] GetDungeonRoomChoices(GameState gs, int floor)
    {
        if (floor < 2 || floor >= GameConstants.DungeonFloorCount) return [];

        var rng = new Random(unchecked(gs.Seed * 397 ^ floor * 7919));
        var pool = new List<DungeonRoomType>
        {
            DungeonRoomType.Normal,
            DungeonRoomType.Rest,
            DungeonRoomType.Treasure,
            DungeonRoomType.Elite
        };
        var first = pool[rng.Next(pool.Count)];
        pool.Remove(first);
        var second = pool[rng.Next(pool.Count)];
        return [first, second];
    }

    /// <summary>Nombre visible de una sala.</summary>
    public static string GetRoomName(DungeonRoomType room) => room switch
    {
        DungeonRoomType.Rest => "Sala de descanso",
        DungeonRoomType.Treasure => "Cámara del tesoro",
        DungeonRoomType.Elite => "Guarida de élite",
        _ => "Salón común"
    };

    /// <summary>Descripción del efecto de una sala.</summary>
    public static string GetRoomDescription(DungeonRoomType room) => room switch
    {
        DungeonRoomType.Rest => "Recuperas un 25% de HP y +" + GameConstants.RestTorchRestore + " de antorcha antes del combate",
        DungeonRoomType.Treasure => "Encuentras oro extra antes del combate",
        DungeonRoomType.Elite => "Enemigo más fuerte (x1,2), recompensas x1,5",
        _ => "Combate estándar"
    };

    /// <summary>Aplica el efecto inmediato de la sala elegida para el piso actual.</summary>
    public static string ChooseDungeonRoom(GameState gs, DungeonRoomType room)
    {
        gs.DungeonRoom = room;
        var p = gs.Player;
        switch (room)
        {
            case DungeonRoomType.Rest:
                int heal = Math.Max(1, (int)(p.MaxHp * GameConstants.RestHealFraction));
                p.Heal(heal);
                gs.DungeonTorch = Math.Min(GameConstants.MaxTorch, gs.DungeonTorch + GameConstants.RestTorchRestore);
                return "Descansas en la sala de descanso: recuperas " + heal + " HP y rellenas la antorcha (+" + GameConstants.RestTorchRestore + ").";

            case DungeonRoomType.Treasure:
                int gold = GameConstants.TreasureBaseGold + GameConstants.TreasureGoldPerFloor * gs.DungeonFloor;
                p.Gold += gold;
                return "Encuentras un cofre en la cámara del tesoro: +" + gold + " oro.";

            case DungeonRoomType.Elite:
                return "La guarida de élite huele a peligro: el enemigo es más fuerte, pero dará mejores recompensas.";

            default:
                return "Cruzas el salón común sin incidentes.";
        }
    }

    /// <summary>Intenta salir de la mazmorra (pierde progreso).</summary>
    public static void ExitDungeon(GameState gs)
    {
        gs.ResetDungeon();
        gs.CurrentLocationId = "village"; // Vuelve a la aldea
        gs.Player.ClearStatusEffects();
    }

    /// <summary>Crea el enemigo correspondiente al piso y la sala actuales de la mazmorra.
    /// Descuenta antorcha por combate y activa la oscuridad si se agota; en sala de élite escala el enemigo.</summary>
    public static Enemy CreateDungeonEnemy(GameState gs)
    {
        var enemy = Enemy.CreateDungeonEnemy(gs.DungeonFloor, gs.Player.Level);

        if (gs.IsInDungeon)
        {
            gs.DungeonTorch = Math.Max(0, gs.DungeonTorch - GameConstants.TorchPerCombat);
            gs.Player.IsInDarkness = gs.DungeonTorch <= 0;
        }

        if (gs.DungeonRoom == DungeonRoomType.Elite && gs.DungeonFloor < GameConstants.DungeonFloorCount)
        {
            double scale = GameConstants.EliteEnemyScale;
            enemy.Name = "Élite · " + enemy.Name;
            enemy.MaxHp = (int)Math.Round(enemy.MaxHp * scale);
            enemy.CurrentHp = enemy.MaxHp;
            enemy.Attack = (int)Math.Round(enemy.Attack * scale);
            enemy.Defense = (int)Math.Round(enemy.Defense * scale);
        }

        return enemy;
    }

    /// <summary>Obtiene el nombre del piso actual de la mazmorra.</summary>
    public static string GetDungeonFloorName(int floor) => floor switch
    {
        1 => "Entrada de la Mazmorra",
        2 => "Salón de los Escudos",
        3 => "Cámara de las Telarañas",
        4 => "Foso del Berserker",
        5 => "Trono del Dragón",
        _ => "Piso " + floor
    };

    /// <summary>Verifica si el jugador ha cumplido la condición de victoria.</summary>
    public static bool CheckVictory(GameState gs)
    {
        if (gs.HasWon) return true;
        // La victoria se marca manualmente al derrotar al jefe del piso 5
        return false;
    }

    /// <summary>Marca la victoria del jugador, limpia la mazmorra y revisa misiones.</summary>
    public static List<Quest> SetVictory(GameState gs)
    {
        gs.HasWon = true;
        gs.ResetDungeon();
        gs.Player.ClearStatusEffects();
        return CheckQuests(gs);
    }

    // ══════════════════════════════════════════════════
    //   RESOLUCIÓN DE COMBATE
    // ══════════════════════════════════════════════════

    /// <summary>Entrega las recompensas de una victoria: oro, experiencia, botín, subidas de nivel,
    /// limpieza de efectos de estado y misiones completadas. Devuelve lo ganado para que la UI lo anuncie.</summary>
    public static BattleReward ResolveVictory(GameState gs, Enemy enemy, Random? rng = null)
    {
        gs.TotalVictories++;

        int gold = enemy.GoldReward;
        int exp = enemy.ExpReward;
        if (gs.IsInDungeon && gs.DungeonRoom == DungeonRoomType.Elite)
        {
            gold = (int)Math.Round(gold * GameConstants.EliteRewardMultiplier);
            exp = (int)Math.Round(exp * GameConstants.EliteRewardMultiplier);
        }

        gs.Player.Gold += gold;

        int levelBefore = gs.Player.Level;
        gs.Player.GainExperience(exp);
        gs.Player.ClearStatusEffects();

        // Si el veneno del último turno dejó al héroe a 0 HP, sobrevive con 1 HP:
        // nunca se guarda una partida con el jugador muerto.
        if (gs.Player.CurrentHp <= 0)
            gs.Player.CurrentHp = 1;

        var loot = RollLoot(gs, enemy, rng ?? Random.Shared);
        if (loot != null)
            gs.Player.Inventory.Add(loot);

        var quests = CheckQuests(gs);

        return new BattleReward(exp, gold, gs.Player.Level - levelBefore, loot, quests);
    }

    private static Item? RollLoot(GameState gs, Enemy enemy, Random rng)
    {
        // El jefe final siempre suelta una poción grande.
        if (enemy.Behavior == EnemyBehavior.Boss && gs.IsInDungeon)
            return ItemCatalog.PotionLarge;

        if (rng.Next(100) >= GameConstants.LootDropChance)
            return null;

        int roll = rng.Next(100);
        if (roll < 45) return ItemCatalog.PotionSmall;
        if (roll < 75) return ItemCatalog.Antidote;
        return ItemCatalog.Bomb;
    }

    /// <summary>Comprueba las misiones y entrega la recompensa de las recién completadas.</summary>
    public static List<Quest> CheckQuests(GameState gs)
    {
        var completed = new List<Quest>();
        var p = gs.Player;
        p.CompletedQuests ??= [];

        foreach (var quest in QuestCatalog.All)
        {
            if (p.CompletedQuests.Contains(quest.Id) || !quest.IsComplete(gs)) continue;

            p.CompletedQuests.Add(quest.Id);
            if (quest.GoldReward > 0) p.Gold += quest.GoldReward;
            if (!string.IsNullOrEmpty(quest.ItemRewardId))
                p.Inventory.Add(ItemCatalog.GetById(quest.ItemRewardId));
            completed.Add(quest);
        }

        return completed;
    }

    /// <summary>Resuelve una derrota: el héroe despierta en la aldea con el HP al máximo,
    /// pierde una parte de su oro y el progreso de la mazmorra. Nunca deja la partida a 0 HP.</summary>
    public static DefeatOutcome ResolveDefeat(GameState gs)
    {
        var player = gs.Player;
        bool wasInDungeon = gs.IsInDungeon;
        int goldLost = (int)(player.Gold * GameConstants.DefeatGoldLossFraction);

        player.Gold -= goldLost;
        gs.ResetDungeon();
        gs.CurrentLocationId = "village";
        player.ClearStatusEffects();
        player.CurrentHp = player.MaxHp;

        return new DefeatOutcome(wasInDungeon, goldLost, player.MaxHp,
            "Has caído en combate... Despiertas en la aldea con las fuerzas recuperadas. Pierdes " + goldLost + " de oro.");
    }

    // ══════════════════════════════════════════════════
    //   SEMILLA, RETO DIARIO Y PUNTUACIÓN
    // ══════════════════════════════════════════════════

    /// <summary>Semilla determinista del reto diario a partir de la fecha (yyyyMMdd).</summary>
    public static int GetDailySeed(DateTime date) =>
        int.Parse(date.ToString("yyyyMMdd", System.Globalization.CultureInfo.InvariantCulture), System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>Puntuación de la partida para la tabla de marcas locales.</summary>
    public static int ComputeScore(GameState gs)
    {
        var p = gs.Player;
        return p.Level * 100
             + gs.TotalVictories * 10
             + gs.DungeonBestFloor * 50
             + p.Gold / 10
             + (gs.HasWon ? 500 : 0);
    }

    // ══════════════════════════════════════════════════
    //   CREACIÓN DE PERSONAJE
    // ══════════════════════════════════════════════════

    /// <summary>Crea un jugador y el estado inicial del juego.</summary>
    public static GameState CreatePlayer(string name, CharacterClass cls, int? seed = null, bool daily = false)
    {
        var n = string.IsNullOrWhiteSpace(name) ? "Héroe" : name;
        var gs = new GameState
        {
            Player = Player.Create(n, cls),
            Seed = seed.HasValue && seed.Value != 0 ? seed.Value : Random.Shared.Next(1, 1_000_000),
            IsDailyChallenge = daily,
            SchemaVersion = GameState.CurrentSchemaVersion
        };
        gs.CurrentLocationId = "village";
        return gs;
    }
}

// -- Result types --

public readonly record struct BuyResult(bool Success, Item? Item, string Message);
public readonly record struct HealResult(bool Success, string Message);
public readonly record struct BattleReward(int ExpGained, int GoldGained, int LevelsGained, Item? Loot = null, IReadOnlyList<Quest>? QuestsCompleted = null);
public readonly record struct DefeatOutcome(bool WasInDungeon, int GoldLost, int RevivedHp, string Message);
public readonly record struct SellResult(bool Success, Item? Item, int GoldGained, string Message);
public readonly record struct EquipResult(bool Success, string Message);
public readonly record struct CombatItemResult(bool Used, string Message, int DamageDealt);
