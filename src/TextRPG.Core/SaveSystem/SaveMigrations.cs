using TextRPG.Core.Constants;
using TextRPG.Core.Models;

namespace TextRPG.Core.SaveSystem;

/// <summary>Migra y completa partidas guardadas de versiones anteriores del formato.</summary>
public static class SaveMigrations
{
    /// <summary>Lleva una partida al formato actual rellenando campos nuevos sin perder progreso.</summary>
    public static GameState Normalize(GameState gs)
    {
        if (gs.Player == null) return gs;

        gs.Player.Inventory ??= [];
        gs.Player.CompletedQuests ??= [];

        // Los nombres y descripciones se regeneran con el idioma activo: una partida guardada
        // en español se lee en inglés al cargarla, y viceversa.
        RefreshItemText(gs.Player.Inventory);
        RefreshItemText(gs.Player.EquippedWeapon);
        RefreshItemText(gs.Player.EquippedArmor);
        RefreshItemText(gs.Player.EquippedAmulet);

        if (string.IsNullOrWhiteSpace(gs.CurrentLocationId) || World.TryGet(gs.CurrentLocationId) == null)
            gs.CurrentLocationId = "village";

        if (gs.Seed == 0)
            gs.Seed = (int)(Math.Abs(gs.CreatedAt.Ticks) % 999_999) + 1;

        gs.DungeonFloor = Math.Clamp(gs.DungeonFloor, 0, GameConstants.DungeonFloorCount);
        gs.DungeonBestFloor = Math.Clamp(Math.Max(gs.DungeonBestFloor, gs.DungeonFloor), 0, GameConstants.DungeonFloorCount);

        // Solo partidas anteriores a la antorcha: en las actuales, recargar la rellenaba y anulaba la oscuridad.
        if (gs.SchemaVersion < GameState.CurrentSchemaVersion && gs.IsInDungeon && gs.DungeonTorch <= 0)
            gs.DungeonTorch = GameConstants.MaxTorch;
        gs.DungeonTorch = Math.Clamp(gs.DungeonTorch, 0, GameConstants.MaxTorch);
        if (!gs.IsInDungeon)
            gs.DungeonTorch = 0;

        if (!Enum.IsDefined(typeof(DungeonRoomType), gs.DungeonRoom))
            gs.DungeonRoom = DungeonRoomType.Normal;
        if (!gs.IsInDungeon)
            gs.DungeonRoom = DungeonRoomType.Normal;

        if (gs.Player.SkillUsesRemaining <= 0)
            gs.Player.SkillUsesRemaining = GameConstants.SkillUsesPerCombat;

        gs.SchemaVersion = GameState.CurrentSchemaVersion;
        return gs;
    }

    private static void RefreshItemText(List<Item> items)
    {
        foreach (var item in items) RefreshItemText(item);
    }

    private static void RefreshItemText(Item? item)
    {
        if (item == null || string.IsNullOrEmpty(item.Id)) return;
        if (!ItemCatalog.TryGetById(item.Id, out var fresh)) return;
        item.Name = fresh.Name;
        item.Description = fresh.Description;
    }
}
