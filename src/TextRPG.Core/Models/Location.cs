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
        new("village", Loc.T("Aldea de Piedragrís"), Loc.T("Un tranquilo pueblo en el borde del bosque. El olor a pan recién hecho llena el aire."), IconPalette.Village, HasShop: true, HasHealer: true, HasEnemies: false),
        new("forest",  Loc.T("Bosque Sombrío"),      Loc.T("Árboles retorcidos bloquean la luz del sol. Crujidos extraños resuenan entre las ramas."),   IconPalette.Forest,  HasEnemies: true),
        new("cave",    Loc.T("Cueva de los Ecos"),   Loc.T("Estalactitas gotean agua helada. Tus pasos resuenan en la oscuridad."),                    IconPalette.Cave,    HasEnemies: true),
        new("ruins",   Loc.T("Ruinas del Antiguo Reino"), Loc.T("Columnas caídas y estatuas rotas testimonian una civilización perdida."),                 IconPalette.Ruins,   HasEnemies: true),
        new("delta",   Loc.T("Delta del Ocaso"),   Loc.T("Ciénagas brumosas donde los árboles retorcidos se reflejan en aguas oscuras. Las luces danzantes extravían a los viajeros."), IconPalette.Ruins, HasEnemies: true),
        new("dungeon", Loc.T("Mazmorra Profunda"), Loc.T("El corazón de la oscuridad. Solo los más fuertes sobreviven aquí."),                              IconPalette.Dungeon, HasEnemies: true, IsDungeon: true),
    ];

    public static Location Get(string id) =>
        TryGet(id) ?? Locations[0];

    public static Location? TryGet(string id) =>
        Locations.FirstOrDefault(l => l.Id == id);
}
