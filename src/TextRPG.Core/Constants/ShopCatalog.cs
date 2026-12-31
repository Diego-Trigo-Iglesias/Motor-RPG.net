using TextRPG.Core.Models;

namespace TextRPG.Core.Constants;

/// <summary>
/// Genera los textos de la tienda desde ItemCatalog, evitando strings duplicados.
/// Cada llamada crea arrays nuevos — son pequeños y sólo se usan al abrir la tienda.
/// </summary>
public static class ShopCatalog
{
    /// <summary>Items disponibles en la tienda, en orden de presentación (con el idioma activo).</summary>
    public static Item[] Items =>
    [
        ItemCatalog.PotionSmall,
        ItemCatalog.PotionLarge,
        ItemCatalog.Antidote,
        ItemCatalog.Bomb,
        ItemCatalog.AmuletOfStrength,
        ItemCatalog.LightArmor,
        ItemCatalog.IronSword,
    ];

    /// <summary>Genera el array de opciones del menú de tienda (texto plano, sin BBCode).</summary>
    public static string[] MenuOptions()
    {
        var items = Items;
        var result = new string[items.Length + 1];
        for (int i = 0; i < items.Length; i++)
            result[i] = HtmlMenuItem(i + 1, items);
        result[items.Length] = Loc.T("[B] Salir");
        return result;
    }

    /// <summary>Genera una línea HTML amigable para el menú de tienda en Web.</summary>
    public static string HtmlMenuItem(int index) // 1-based
        => HtmlMenuItem(index, Items);

    private static string HtmlMenuItem(int index, Item[] items)
    {
        if (index < 1 || index > items.Length) return "";
        var item = items[index - 1];
        return Loc.F("[{0}] {1} ({2} oro) {3}", index, item.Name, item.Price, item.ToStatString());
    }
}
