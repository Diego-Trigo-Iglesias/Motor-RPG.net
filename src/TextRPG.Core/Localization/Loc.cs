using System.Globalization;

namespace TextRPG.Core;

/// <summary>
/// Localización es/en del juego (punto 10 de la hoja de ruta).
/// La cadena en español es la clave (estilo gettext): si el idioma activo es español
/// o no hay traducción, se devuelve el texto original, así que el español nunca se rompe.
/// </summary>
public static class Loc
{
    public const string Spanish = "es";
    public const string English = "en";

    private static string _language = Spanish;

    /// <summary>Idioma activo: "es" o "en".</summary>
    public static string Language => _language;

    /// <summary>True si el idioma activo es inglés.</summary>
    public static bool IsEnglish => _language == English;

    /// <summary>Se dispara cuando cambia el idioma activo.</summary>
    public static event Action? LanguageChanged;

    /// <summary>Idiomas soportados por la interfaz.</summary>
    public static IReadOnlyList<string> SupportedLanguages { get; } = [Spanish, English];

    /// <summary>Cambia el idioma activo. Cualquier valor que no sea inglés se normaliza a español.</summary>
    public static void SetLanguage(string? language)
    {
        var normalized = Normalize(language);
        if (normalized == _language) return;
        _language = normalized;
        LanguageChanged?.Invoke();
    }

    /// <summary>Normaliza un código de idioma: cualquier variante de inglés → "en"; el resto → "es".</summary>
    public static string Normalize(string? language)
    {
        if (string.IsNullOrWhiteSpace(language)) return Spanish;
        return language.Trim().StartsWith("en", StringComparison.OrdinalIgnoreCase) ? English : Spanish;
    }

    /// <summary>Traduce un texto en español al idioma activo.</summary>
    public static string T(string spanish)
    {
        if (_language == English && LocEnglish.TryGet(spanish, out var english))
            return english;
        return spanish;
    }

    /// <summary>Traduce una plantilla con marcadores {0}, {1}… y la formatea con InvariantCulture.</summary>
    public static string F(string spanishFormat, params object?[] args)
    {
        var template = T(spanishFormat);
        return args.Length == 0 ? template : string.Format(CultureInfo.InvariantCulture, template, args);
    }
}
