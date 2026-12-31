using TextRPG.Core.Models;

namespace TextRPG.Core.Engine;

/// <summary>Resultado de una ronda de combate con soporte para behaviors y efectos.</summary>
public record CombatRound(
    int PlayerDamage,
    int EnemyDamage,
    bool PlayerDodged,
    bool EnemyDodged,
    bool IsCritical,
    int PoisonDamage = 0,
    bool ShieldActive = false,
    int BossChargeCounter = 0,
    bool BossIsUnleashing = false,
    string BehaviorMessage = ""
)
{
    /// <summary>Si el jugador usó Defensa este turno.</summary>
    public bool PlayerDefended { get; init; }
    /// <summary>Si el jugador usó Ataque Fuerte.</summary>
    public bool WasHeavyAttack { get; init; }
    /// <summary>Si el enemigo está enfurecido (Berserker/Boss).</summary>
    public bool EnemyIsEnraged { get; init; }
    /// <summary>Indicador visual para mostrar en UI.</summary>
    public string EnemyBehaviorIcon { get; init; } = "";
    /// <summary>Si el jugador usó la habilidad de su clase.</summary>
    public bool WasClassSkill { get; init; }
    /// <summary>Nombre de la habilidad usada (vacío si no hubo).</summary>
    public string SkillName { get; init; } = "";
    /// <summary>Si el golpe aturdió al enemigo y le impidió contraatacar.</summary>
    public bool EnemyStunned { get; init; }
    /// <summary>Si el golpe ignoró el escudo y la defensa del enemigo.</summary>
    public bool IgnoredShield { get; init; }
}
