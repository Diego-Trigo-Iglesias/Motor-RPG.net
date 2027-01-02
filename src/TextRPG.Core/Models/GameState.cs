namespace TextRPG.Core.Models;

/// <summary>Estado completo del juego. Persistible para guardado/carga.</summary>
public class GameState
{
    /// <summary>Versión actual del formato de guardado.</summary>
    public const int CurrentSchemaVersion = 2;

    public Player Player { get; set; } = null!;
    public string CurrentLocationId { get; set; } = "village";
    public int TotalBattles { get; set; } = 0;
    public int TotalVictories { get; set; } = 0;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastSavedAt { get; set; } = DateTime.UtcNow;

    //  Semilla y reto diario 
    /// <summary>Semilla de la partida (decide las salas de la mazmorra). 0 = sin asignar.</summary>
    public int Seed { get; set; } = 0;

    /// <summary>True si la partida pertenece al reto diario.</summary>
    public bool IsDailyChallenge { get; set; } = false;

    //  Versión del formato 
    /// <summary>Versión del formato de guardado con la que se creó la partida.</summary>
    public int SchemaVersion { get; set; } = 1;

    //  Mazmorra 
    /// <summary>Piso actual de la mazmorra. 0 = no está en la mazmorra.</summary>
    public int DungeonFloor { get; set; } = 0;

    /// <summary>Antorcha restante en la mazmorra (0 = oscuridad).</summary>
    public int DungeonTorch { get; set; } = 0;

    /// <summary>Sala elegida para el piso actual de la mazmorra.</summary>
    public DungeonRoomType DungeonRoom { get; set; } = DungeonRoomType.Normal;

    /// <summary>True mientras el combate del piso actual no se ha ganado. El enemigo no se guarda:
    /// al cargar con esto a true se retoma el combate en vez de dar el piso por superado.</summary>
    public bool DungeonCombatPending { get; set; } = false;

    /// <summary>Piso más profundo alcanzado en la mazmorra.</summary>
    public int DungeonBestFloor { get; set; } = 0;

    /// <summary>True si el jugador ha completado el juego (venció al jefe final).</summary>
    public bool HasWon { get; set; } = false;

    public Location CurrentLocation => World.Get(CurrentLocationId);

    /// <summary>Indica si el jugador está actualmente dentro de la mazmorra.</summary>
    public bool IsInDungeon => DungeonFloor >= 1;

    /// <summary>Resetea el progreso de mazmorra (al salir o morir).</summary>
    public void ResetDungeon()
    {
        DungeonFloor = 0;
        DungeonTorch = 0;
        DungeonRoom = DungeonRoomType.Normal;
        DungeonCombatPending = false;
        if (Player != null) Player.IsInDarkness = false;
    }
}
