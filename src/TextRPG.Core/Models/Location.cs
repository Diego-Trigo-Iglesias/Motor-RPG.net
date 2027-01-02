using TextRPG.Core.Rendering;

namespace TextRPG.Core.Models;

public record Location(
    string Id,
    string Name,
    string Description,
    string IconKey,
    bool HasShop = false,
    bool HasHealer = false,
    bool HasEnemies = true,
    bool IsDungeon = false
);

public static class World
{
    /// <summary>Localizaciones del mundo con los textos en el idioma activo.</summary>
    public static Location[] Locations =>
    [
        new("village", Loc.T("Aldea de Piedragrís"), Loc.T("El último refugio de Valdumbra. Mientras arda su forja, aún queda esperanza."), IconPalette.Village, HasShop: true, HasHealer: true, HasEnemies: false),
        new("forest",  Loc.T("Bosque Sombrío"),      Loc.T("Árboles retorcidos devoran la luz. Algo antiguo acecha entre las ramas, y no duerme."),   IconPalette.Forest,  HasEnemies: true),
        new("cave",    Loc.T("Cueva de los Ecos"),   Loc.T("Agua helada gotea en la negrura. Cada paso despierta un eco... y algo más."),                    IconPalette.Cave,    HasEnemies: true),
        new("ruins",   Loc.T("Ruinas del Antiguo Reino"), Loc.T("Columnas caídas y reyes de piedra sin rostro. Aquí cayó la vieja Valdumbra."),                 IconPalette.Ruins,   HasEnemies: true),
        new("delta",   Loc.T("Delta del Ocaso"),   Loc.T("Ciénagas de bruma donde muere el sol. Luces danzantes arrastran al fango a los incautos."), IconPalette.Ruins, HasEnemies: true),
        new("dungeon", Loc.T("Mazmorra Profunda"), Loc.T("El corazón oscuro de Valdumbra. Muchos bajaron; casi nadie volvió."),                              IconPalette.Dungeon, HasEnemies: true, IsDungeon: true),
    ];

    public static Location Get(string id) =>
        TryGet(id) ?? Locations[0];

    public static Location? TryGet(string id) =>
        Locations.FirstOrDefault(l => l.Id == id);
}
