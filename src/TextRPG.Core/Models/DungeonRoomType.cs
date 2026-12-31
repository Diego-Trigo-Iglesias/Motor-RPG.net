namespace TextRPG.Core.Models;

/// <summary>Tipo de sala que el jugador puede elegir entre pisos de la mazmorra.</summary>
public enum DungeonRoomType
{
    /// <summary>Combate estándar sin bonus.</summary>
    Normal,
    /// <summary>Descanso antes del combate: recupera HP y antorcha.</summary>
    Rest,
    /// <summary>Cofre antes del combate: oro extra.</summary>
    Treasure,
    /// <summary>Enemigo más fuerte con mejores recompensas.</summary>
    Elite
}
