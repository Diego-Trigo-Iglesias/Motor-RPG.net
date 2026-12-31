namespace TextRPG.Core;

/// <summary>Diccionario inglés. Se construye una sola vez a partir de los bloques por área.</summary>
internal static class LocEnglish
{
    private static readonly Dictionary<string, string> Map = Build();

    public static bool TryGet(string spanish, out string english) => Map.TryGetValue(spanish, out english!);

    private static Dictionary<string, string> Build()
    {
        var map = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var part in new[] { LocEnglishCore.Strings, LocEnglishWeb.Strings, LocEnglishDesktop.Strings })
        {
            foreach (var pair in part) map[pair.Key] = pair.Value;
        }
        return map;
    }
}
