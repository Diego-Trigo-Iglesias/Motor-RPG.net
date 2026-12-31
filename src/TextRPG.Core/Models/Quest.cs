namespace TextRPG.Core.Models;

/// <summary>Misión del juego: se completa al cumplirse su condición y da una recompensa única.</summary>
public sealed record Quest(
    string Id,
    string Name,
    string Description,
    Func<GameState, bool> IsComplete,
    int GoldReward = 0,
    string? ItemRewardId = null);

/// <summary>Catálogo de misiones disponibles.</summary>
public static class QuestCatalog
{
    public static readonly Quest FirstBlood = new(
        "first_blood",
        "Primera sangre",
        "Gana tu primer combate.",
        gs => gs.TotalVictories >= 1,
        GoldReward: 25);

    public static readonly Quest DungeonCrawler = new(
        "dungeon_crawler",
        "Explorador de la mazmorra",
        "Alcanza el piso 3 de la Mazmorra Profunda.",
        gs => gs.DungeonBestFloor >= 3,
        ItemRewardId: "potion_large");

    public static readonly Quest DragonSlayer = new(
        "dragon_slayer",
        "Cazador de dragones",
        "Derrota al Dragón Ancestral.",
        gs => gs.HasWon,
        GoldReward: 200);

    public static readonly Quest[] All = [FirstBlood, DungeonCrawler, DragonSlayer];

    public static Quest? GetById(string id) => Array.Find(All, q => q.Id == id);
}
