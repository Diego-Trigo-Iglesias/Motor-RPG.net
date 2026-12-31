namespace TextRPG.Core.Models;

/// <summary>Misión del juego: se completa al cumplirse su condición y da una recompensa única.</summary>
public sealed record Quest(
    string Id,
    string Name,
    string Description,
    Func<GameState, bool> IsComplete,
    int GoldReward = 0,
    string? ItemRewardId = null);

/// <summary>Catálogo de misiones disponibles. Cada acceso crea las misiones con el idioma activo.</summary>
public static class QuestCatalog
{
    public static Quest FirstBlood => new(
        "first_blood",
        Loc.T("Primera sangre"),
        Loc.T("Gana tu primer combate."),
        gs => gs.TotalVictories >= 1,
        GoldReward: 25);

    public static Quest DungeonCrawler => new(
        "dungeon_crawler",
        Loc.T("Explorador de la mazmorra"),
        Loc.T("Alcanza el piso 3 de la Mazmorra Profunda."),
        gs => gs.DungeonBestFloor >= 3,
        ItemRewardId: "potion_large");

    public static Quest DragonSlayer => new(
        "dragon_slayer",
        Loc.T("Cazador de dragones"),
        Loc.T("Derrota al Dragón Ancestral."),
        gs => gs.HasWon,
        GoldReward: 200);

    public static Quest[] All => [FirstBlood, DungeonCrawler, DragonSlayer];

    public static Quest? GetById(string id) => Array.Find(All, q => q.Id == id);
}
