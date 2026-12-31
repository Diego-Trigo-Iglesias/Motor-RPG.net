using System.Text.Json;
using TextRPG.Core.Models;

namespace TextRPG.Core.SaveSystem;

public sealed class SaveManager : ISaveManager
{
    private readonly string _saveDirectory;

    public SaveManager(string directoryPath)
    {
        ArgumentException.ThrowIfNullOrEmpty(directoryPath);
        _saveDirectory = directoryPath;
        if (!Directory.Exists(_saveDirectory))
            Directory.CreateDirectory(_saveDirectory);
    }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true
    };

    public void Save(GameState state, string slotName)
    {
        ArgumentException.ThrowIfNullOrEmpty(slotName);

        state.LastSavedAt = DateTime.UtcNow;
        var filePath = GetFilePath(slotName);
        var json = JsonSerializer.Serialize(state, JsonOptions);

        // Se escribe aparte y se renombra: un corte a mitad no estropea la partida anterior.
        var tempPath = filePath + ".tmp";
        File.WriteAllText(tempPath, json);
        File.Move(tempPath, filePath, overwrite: true);
    }

    public GameState? Load(string slotName)
    {
        ArgumentException.ThrowIfNullOrEmpty(slotName);

        var filePath = GetFilePath(slotName);
        if (!File.Exists(filePath))
            return null;

        return ReadState(filePath);
    }

    /// <exception cref="InvalidDataException">El archivo no contiene una partida válida.</exception>
    private static GameState ReadState(string filePath)
    {
        try
        {
            var state = JsonSerializer.Deserialize<GameState>(File.ReadAllText(filePath));
            if (state?.Player != null)
                return SaveMigrations.Normalize(state);
        }
        catch (JsonException ex)
        {
            throw new InvalidDataException($"La partida '{Path.GetFileName(filePath)}' está dañada.", ex);
        }
        throw new InvalidDataException($"La partida '{Path.GetFileName(filePath)}' no tiene jugador.");
    }

    public bool SaveExists(string slotName)
    {
        ArgumentException.ThrowIfNullOrEmpty(slotName);
        return File.Exists(GetFilePath(slotName));
    }

    public void Delete(string slotName)
    {
        ArgumentException.ThrowIfNullOrEmpty(slotName);

        var filePath = GetFilePath(slotName);
        if (File.Exists(filePath))
            File.Delete(filePath);
    }

    public List<SaveInfo> ListSaves()
    {
        if (!Directory.Exists(_saveDirectory))
            return [];

        var saves = new List<SaveInfo>();

        foreach (var filePath in Directory.GetFiles(_saveDirectory, "*.json"))
        {
            try
            {
                var state = ReadState(filePath);
                var slotName = Path.GetFileNameWithoutExtension(filePath);
                var playerInfo = $"{state.Player.Name} ({state.Player.Class} Lv.{state.Player.Level})";
                saves.Add(new SaveInfo(slotName, playerInfo, state.LastSavedAt));
            }
            catch (Exception ex) when (ex is InvalidDataException or IOException or UnauthorizedAccessException)
            {
                // No se puede mostrar en la lista; Load informa del motivo al intentar abrirla.
            }
        }

        return saves;
    }

    private string GetFilePath(string slotName)
    {
        var safeName = SanitizeSlotName(slotName);
        return Path.Combine(_saveDirectory, $"{safeName}.json");
    }

    // Lista fija: Path.GetInvalidFileNameChars() solo incluye '/' y '\0' en Linux y macOS.
    private const string InvalidChars = "<>:\"/\\|?*";

    private static string SanitizeSlotName(string slotName)
    {
        var safeName = string.Concat(slotName.Where(ch => !char.IsControl(ch) && !InvalidChars.Contains(ch)));
        if (string.IsNullOrWhiteSpace(safeName))
            throw new ArgumentException("El nombre de la partida no tiene ningún carácter válido.", nameof(slotName));
        return safeName;
    }
}
