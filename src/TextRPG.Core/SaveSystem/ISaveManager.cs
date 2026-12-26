using TextRPG.Core.Models;

namespace TextRPG.Core.SaveSystem;

public interface ISaveManager
{
    void Save(GameState state, string slotName);
    /// <summary>Carga una partida. Devuelve null si no existe.</summary>
    /// <exception cref="InvalidDataException">El archivo existe, pero está dañado.</exception>
    GameState? Load(string slotName);
    bool SaveExists(string slotName);
    void Delete(string slotName);
    List<SaveInfo> ListSaves();
}

public record SaveInfo(string Slot, string PlayerInfo, DateTime LastSavedAt);
