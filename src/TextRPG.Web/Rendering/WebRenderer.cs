using TextRPG.Core;
using TextRPG.Core.Constants;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using TextRPG.Core.Engine;
using TextRPG.Core.Rendering;
using TextRPG.Core.PixelArt;

namespace TextRPG.Web.Rendering;

/// <summary>
/// WebRenderer para Blazor WASM.
/// Captura el estado de renderizado para que el componente Blazor lo muestre.
/// Los textos se localizan con Loc (es/en).
/// </summary>
public sealed class WebRenderer
{
    // Estado de la UI
    public string Title { get; private set; } = "";
    public string StatusLine { get; private set; } = "";
    public string LocationName { get; private set; } = "";
    public string LocationDesc { get; private set; } = "";
    public string LocationId { get; private set; } = "";
    public string EnemyName { get; private set; } = "";
    public CombatRound? LastRound { get; set; }
    public int LastRoundNum { get; set; }

    // Nuevos campos para behaviors y mazmorra
    public string EnemyBehaviorLabel { get; private set; } = "";
    public string EnemyBehaviorIcon { get; private set; } = "";
    /// <summary>Qué hará el enemigo en la próxima ronda (se muestra en la UI para anticiparse).</summary>
    public string EnemyIntent { get; private set; } = "";
    public int DungeonFloor { get; set; } = 0;
    public int DungeonMaxFloor { get; set; } = 5;
    public bool HasPoison { get; set; }
    /// <summary>Estado del silencio, para dibujar el indicador en el lienzo.</summary>
    public bool SfxMuted { get; set; }

    public SpriteData? PlayerSprite { get; set; }
    public SpriteData? EnemySprite { get; set; }
    public SpriteData? LocationSprite { get; set; }
    public SpriteData? EffectSprite { get; set; }

    public HpBarData? PlayerHp { get; set; }
    public HpBarData? EnemyHp { get; set; }

    public List<string> Messages { get; } = new();
    public Screen CurrentScreen { get; private set; } = Screen.Title;

    public enum Screen
    {
        Title,
        CreateCharacter,
        MainMenu,
        Combat,
        Victory,
        Defeat,
        Shop,
        Heal,
        Inventory,
        Travel,
        Save,
        Paused,
        SaveTransfer,
        // Nuevas
        DungeonEntrance,
        DungeonFloor
    }

    // Métodos de renderizado

    public void Clear()
    {
        Messages.Clear();
        PlayerSprite = null;
        EnemySprite = null;
        LocationSprite = null;
        EffectSprite = null;
        EnemyIntent = "";
        EnemyBehaviorLabel = "";
        EnemyBehaviorIcon = "";
        HasPoison = false;
        LastRound = null;
        LastRoundNum = 0;
    }

    public void PrintTitle()
    {
        CurrentScreen = Screen.Title;
        Title = "Leyendas de Valdumbra";
        Messages.Add(Loc.T("Forja tu leyenda antes de que caiga la noche."));
        Messages.Add(Loc.T("Creado con .NET 8 + Blazor WASM."));
    }

    public void PrintStatus(Player p)
    {
        PlayerSprite = SpriteData.FromPixelSprite(PlayerSprites.ForClass(p.Class));
        PlayerHp = new HpBarData { Current = p.CurrentHp, Max = p.MaxHp, Label = "HP" };

        string poison = p.PoisonTurnsRemaining > 0 ? Loc.F(" · Veneno ({0}t)", p.PoisonTurnsRemaining) : "";
        string dark = p.IsInDarkness ? Loc.T(" · A oscuras") : "";
        StatusLine = p.Name + "  (" + p.Class + " Lv." + p.Level + ")  " +
                     Loc.F("Oro: {0}  ATK: {1}  DEF: {2}", p.Gold, p.TotalAttack, p.TotalDefense) + poison + dark;
    }

    public void PrintLocation(Location loc)
    {
        LocationName = loc.Name;
        LocationDesc = loc.Description;
        LocationId = loc.Id;
        LocationSprite = SpriteData.FromPixelSprite(LocationSprites.ForId(loc.Id));
    }

    public void PrintCombatHeader(Player player, Enemy enemy)
    {
        CurrentScreen = Screen.Combat;
        EnemyName = enemy.Name;
        PlayerSprite = SpriteData.FromPixelSprite(PlayerSprites.ForClass(player.Class));
        EnemySprite = SpriteData.FromPixelSprite(EnemySprites.ForName(enemy.Name));
        PlayerHp = new HpBarData { Current = player.CurrentHp, Max = player.MaxHp, Label = player.Name + " HP" };
        EnemyHp = new HpBarData { Current = enemy.CurrentHp, Max = enemy.MaxHp, Label = enemy.Name + " HP" };

        // Información de comportamiento
        EnemyBehaviorLabel = GetBehaviorLabel(enemy);
        EnemyBehaviorIcon = GetBehaviorIcon(enemy);
        EnemyIntent = enemy.IntentText;
        HasPoison = player.PoisonTurnsRemaining > 0;

        Messages.Add(Loc.F("¡{0} te cierra el paso!", enemy.Name));
        if (enemy.Behavior != EnemyBehavior.Normal)
            Messages.Add(GetBehaviorDescription(enemy.Behavior) + ".");
    }

    /// <summary>Refresca las barras de HP y el estado de veneno tras usar un objeto o poción en combate.</summary>
    public void RefreshHpBars(Player player, Enemy enemy)
    {
        PlayerHp = new HpBarData { Current = player.CurrentHp, Max = player.MaxHp, Label = player.Name + " HP" };
        EnemyHp = new HpBarData { Current = Math.Max(0, enemy.CurrentHp), Max = enemy.MaxHp, Label = enemy.Name + " HP" };
        HasPoison = player.PoisonTurnsRemaining > 0;
        EnemyIntent = enemy.IntentText;
        PlayerSprite = SpriteData.FromPixelSprite(PlayerSprites.ForClass(player.Class));
    }

    public void PrintCombatRound(Player player, Enemy enemy, CombatRound round, int roundNum)
    {
        LastRound = round;
        LastRoundNum = roundNum;
        EnemyIntent = enemy.IntentText;
        PlayerHp = new HpBarData { Current = player.CurrentHp, Max = player.MaxHp, Label = player.Name + " HP" };
        EnemyHp = new HpBarData { Current = Math.Max(0, enemy.CurrentHp), Max = enemy.MaxHp, Label = enemy.Name + " HP" };
        HasPoison = player.PoisonTurnsRemaining > 0;

        // Mensaje de comportamiento
        if (!string.IsNullOrEmpty(round.BehaviorMessage))
            Messages.Add(round.BehaviorMessage);

        // Veneno
        if (round.PoisonDamage > 0)
            Messages.Add(Loc.F("Veneno: -{0} HP ({1} turnos restantes)", round.PoisonDamage, player.PoisonTurnsRemaining));

        // Ataque del jugador
        string actionName = round.WasClassSkill ? round.SkillName
            : round.WasHeavyAttack ? Loc.T("Ataque Fuerte")
            : round.PlayerDefended ? Loc.T("Defensa")
            : Loc.T("Ataque");

        if (round.EnemyDodged)
            Messages.Add(Loc.F("{0} esquivó tu {1}.", enemy.Name, actionName));
        else if (round.IgnoredShield)
            Messages.Add((round.IsCritical ? Loc.T("¡GOLPE CRÍTICO! ") : "") + Loc.F("{0} perfora la defensa: {1} de daño a {2}.", actionName, round.PlayerDamage, enemy.Name));
        else if (round.ShieldActive)
            Messages.Add(Loc.F("{0} golpea el escudo! Daño reducido: {1}", actionName, round.PlayerDamage));
        else if (round.IsCritical)
            Messages.Add(Loc.F("¡GOLPE CRÍTICO! {0}: {1} de daño.", actionName, round.PlayerDamage));
        else
            Messages.Add(Loc.F("{0}: {1} de daño a {2}.", actionName, round.PlayerDamage, enemy.Name));

        // Contraataque enemigo
        if (enemy.IsAlive && round.EnemyStunned)
        {
            Messages.Add(Loc.F("{0} queda aturdido y pierde su turno.", enemy.Name));
        }
        else if (enemy.IsAlive && !round.PlayerDodged && round.EnemyDamage > 0)
        {
            string defSuffix = round.PlayerDefended ? Loc.T(" (mitigado por defensa)") : "";
            Messages.Add(Loc.F("{0} te golpea por {1}{2}.", enemy.Name, round.EnemyDamage, defSuffix));
        }
        else if (enemy.IsAlive && round.PlayerDodged)
        {
            Messages.Add(Loc.F("Esquivas el ataque de {0}!", enemy.Name));
        }

        // Enfurecimiento
        if (round.EnemyIsEnraged)
            Messages.Add(Loc.F("¡{0} está ENFURECIDO!", enemy.Name));
    }

    public void PrintVictory(Enemy enemy, int exp, int gold)
    {
        CurrentScreen = Screen.Victory;
        EnemyIntent = "";
        HasPoison = false;
        EffectSprite = SpriteData.FromPixelSprite(EffectSprites.Victory);
        Messages.Add(Loc.F("¡{0} cae ante ti! +{1} EXP  +{2} Oro", enemy.Name, exp, gold));
    }

    public void PrintDefeat()
    {
        CurrentScreen = Screen.Defeat;
        Messages.Add(Loc.T("Has caído... y la noche avanza sobre Valdumbra."));
    }

    public void PrintLevelUp(Player p)
    {
        Messages.Add(Loc.F("¡SUBIDA DE NIVEL! Nivel {0} — HP: {1} ATK: {2} DEF: {3}", p.Level, p.MaxHp, p.Attack, p.Defense));
        EffectSprite = SpriteData.FromPixelSprite(PlayerSprites.ForClass(p.Class));
    }

    public void MarkupLine(string text) => Messages.Add(text);

    public void WritePlayerStats(Player player, GameState state)
    {
        PlayerSprite = SpriteData.FromPixelSprite(PlayerSprites.ForClass(player.Class));
        Messages.Add("=== " + player.Name + " ===");
        Messages.Add(Loc.F("Clase: {0} | Nivel: {1}", player.Class, player.Level));
        Messages.Add("HP: " + player.CurrentHp + "/" + player.MaxHp + " | ATK: " + player.TotalAttack + " | DEF: " + player.TotalDefense);
        Messages.Add(Loc.F("Oro: {0} | EXP: {1}/{2}", player.Gold, player.Experience, player.ExperienceToNextLevel));
        Messages.Add(Loc.F("Batallas: {0} | Victorias: {1}", state.TotalBattles, state.TotalVictories));
        Messages.Add(Loc.F("Semilla: {0}", state.Seed) + (state.IsDailyChallenge ? Loc.T(" (reto diario)") : ""));
        if (state.HasWon)
            Messages.Add(Loc.T("¡VALDUMBRA ESTÁ A SALVO!"));
        if (state.IsInDungeon)
            Messages.Add(Loc.F("EN MAZMORRA — Piso {0} | Antorcha: {1}/{2} | Sala: {3}", state.DungeonFloor, state.DungeonTorch, GameConstants.MaxTorch, GameActions.GetRoomName(state.DungeonRoom)));
        Messages.Add(Loc.F("Misiones completadas: {0}/{1}", player.CompletedQuests.Count, QuestCatalog.All.Length));

        var eq = player.GetEquippedItems();
        if (eq.Count > 0)
        {
            Messages.Add(Loc.T("[EQUIPADO]"));
            foreach (var item in eq)
                Messages.Add("  * " + item.ToDetailString());
        }
        if (player.Inventory.Count > 0)
        {
            Messages.Add(Loc.T("Objetos:"));
            foreach (var item in player.Inventory)
                Messages.Add("  - " + item.ToDetailString());
        }
    }

    // Animaciones

    public void PlayTravelAnimation(string fromId, string toId)
    {
        LocationSprite = SpriteData.FromPixelSprite(LocationSprites.ForId(toId));
        Messages.Add(Loc.F("Viajando a {0}...", World.Get(toId).Name));
    }

    public void PlayHealAnimation()
    {
        EffectSprite = SpriteData.FromPixelSprite(EffectSprites.Heal);
        Messages.Add(Loc.T("HP restaurado."));
    }

    public void PlayExploreAnimation(string locationId)
    {
        LocationSprite = SpriteData.FromPixelSprite(LocationSprites.ForId(locationId));
        Messages.Add(Loc.T("Te adentras en la oscuridad..."));
    }

    public void PlayClassSelectionAnimation(CharacterClass cls)
    {
        PlayerSprite = SpriteData.FromPixelSprite(PlayerSprites.ForClass(cls));
        Messages.Add(Loc.T("Tu héroe está listo. Valdumbra aguarda."));
    }

    // UI State

    public void SetScreen(Screen screen) => CurrentScreen = screen;

    public object GetRenderState(Player? player, Enemy? enemy, GameState? gameState)
    {
        var screen = CurrentScreen switch
        {
            Screen.Title => "Title",
            Screen.CreateCharacter => "CreateCharacter",
            Screen.MainMenu => "MainMenu",
            Screen.Combat => "Combat",
            Screen.Victory => "Victory",
            Screen.Defeat => "Defeat",
            Screen.Shop => "Shop",
            Screen.Travel => "Travel",
            Screen.Inventory => "Inventory",
            Screen.SaveTransfer => "SaveTransfer",
            Screen.DungeonEntrance => "DungeonEntrance",
            Screen.DungeonFloor => "DungeonFloor",
            _ => "MainMenu"
        };

        var menu = CurrentScreen switch
        {
            Screen.MainMenu => GetMainMenu(gameState?.CurrentLocation, player, gameState),
            Screen.Combat => GetCombatMenu(player),
            Screen.Victory => new[] { Loc.T("[Enter] Continuar") },
            Screen.Defeat => new[] { Loc.T("[Enter] Volver al inicio") },
            Screen.Title => new[] { Loc.T("[Enter] Iniciar Aventura") },
            Screen.CreateCharacter => new[] { Loc.T("[1] Guerrero"), Loc.T("[2] Mago"), Loc.T("[3] Pícaro") },
            Screen.Travel => GetTravelMenu(gameState),
            Screen.Shop => GetShopMenu(player),
            Screen.Inventory => new[] { Loc.T("[Enter] Volver") },
            Screen.SaveTransfer => new[] { Loc.T("[1] Copiar"), Loc.T("[2] Descargar"), Loc.T("[3] Importar"), Loc.T("[B] Volver") },
            Screen.DungeonEntrance => new[] { Loc.T("[1] Entrar"), Loc.T("[2] Volver") },
            Screen.DungeonFloor => GetDungeonFloorMenu(player),
            _ => Array.Empty<string>()
        };

        return new
        {
            screen,
            location = LocationId,
            // Solo donde se dibujan: son 12.000 píxeles que antes viajaban a JS en cada acción del juego.
            titleSprites = CurrentScreen is Screen.Title or Screen.CreateCharacter
                ? new[]
                {
                    SpriteData.FromPixelSprite(PlayerSprites.Warrior),
                    SpriteData.FromPixelSprite(PlayerSprites.Mage),
                    SpriteData.FromPixelSprite(PlayerSprites.Rogue)
                }
                : null,
            playerSprite = PlayerSprite,
            enemySprite = screen == "Combat" || screen == "Victory" ? EnemySprite : null,
            locationSprite = LocationSprite,
            hpBar = player != null ? new { current = player.CurrentHp, max = player.MaxHp } : null,
            playerHpBar = PlayerHp,
            enemyHpBar = EnemyHp,
            playerName = player?.Name ?? "",
            playerClass = player?.Class.ToString() ?? "",
            playerLevel = player?.Level ?? 1,
            playerAtk = player?.TotalAttack ?? 0,
            playerDef = player?.TotalDefense ?? 0,
            playerGold = player?.Gold ?? 0,
            enemyName = EnemyName,
            locationName = LocationName,
            locationDesc = LocationDesc,
            messages = Messages,
            menu = menu,
            combatRound = LastRoundNum,
            animations = new
            {
                isCritical = LastRound?.IsCritical ?? false,
                action = LastRound == null ? "attack"
                    : LastRound.WasClassSkill ? "skill"
                    : LastRound.WasHeavyAttack ? "heavy"
                    : LastRound.PlayerDefended ? "defend"
                    : "attack",
                playerClass = player?.Class.ToString() ?? "",
                skillName = LastRound?.SkillName ?? "",
                enemyDodged = LastRound?.EnemyDodged ?? false,
                playerDodged = LastRound?.PlayerDodged ?? false,
                enemyStunned = LastRound?.EnemyStunned ?? false,
                ignoredShield = LastRound?.IgnoredShield ?? false,
                shieldActive = LastRound?.ShieldActive ?? false,
                enemyEnraged = LastRound?.EnemyIsEnraged ?? false,
                bossUnleashing = LastRound?.BossIsUnleashing ?? false,
                defending = LastRound?.PlayerDefended ?? false,
                damageToEnemy = LastRound?.PlayerDamage ?? 0,
                damageToPlayer = LastRound?.EnemyDamage ?? 0,
                enemyBehavior = enemy?.Behavior.ToString() ?? "Normal"
            },
            // Nuevos campos
            enemyBehavior = EnemyBehaviorLabel,
            enemyBehaviorIcon = EnemyBehaviorIcon,
            hasPoison = HasPoison,
            dungeonFloor = DungeonFloor,
            dungeonMaxFloor = DungeonMaxFloor,
            hasWon = gameState?.HasWon ?? false,
            isInDungeon = gameState?.IsInDungeon ?? false,
            // Intención del enemigo y datos ampliados para el HUD
            enemyIntent = EnemyIntent,
            playerExp = player?.Experience ?? 0,
            playerExpNext = player?.ExperienceToNextLevel ?? 0,
            playerMaxHp = player?.MaxHp ?? 0,
            potionCount = player != null ? GameActions.PotionCount(player) : 0,
            // 1.2.0: semilla, antorcha, oscuridad, habilidad y sonido
            seed = gameState?.Seed ?? 0,
            isDaily = gameState?.IsDailyChallenge ?? false,
            dungeonTorch = gameState?.DungeonTorch ?? 0,
            dungeonRoom = gameState != null ? GameActions.GetRoomName(gameState.DungeonRoom) : "",
            darkness = player?.IsInDarkness ?? false,
            skillName = player?.SkillName ?? "",
            skillUses = player?.SkillUsesRemaining ?? 0,
            bombCount = player != null ? GameActions.ItemCount(player, "bomb") : 0,
            antidoteCount = player != null ? GameActions.ItemCount(player, "antidote") : 0,
            sfxMuted = SfxMuted,
            language = Loc.Language
        };
    }

    private string[] GetMainMenu(Location? loc, Player? player, GameState? gs)
    {
        var items = new List<string>();
        if (loc?.HasEnemies ?? false) items.Add(Loc.T("[1] Explorar"));
        items.Add(Loc.T("[2] Viajar"));
        if (loc?.HasShop ?? false) items.Add(Loc.T("[3] Tienda"));
        if (loc?.HasHealer ?? false) items.Add(Loc.F("[4] Curandero ({0} oro)", GameConstants.HealCost));
        items.Add(Loc.T("[5] Inventario"));
        if (player != null && GameActions.HasUsablePotion(player))
            items.Add(Loc.F("[6] Usar poción ({0} en inventario)", GameActions.PotionCount(player)));
        items.Add(Loc.T("[8] Copia de seguridad"));
        return items.ToArray();
    }

    private string[] GetCombatMenu(Player? player)
    {
        var items = new List<string>
        {
            Loc.T("[1] Atacar"),
            Loc.T("[2] Ataque fuerte"),
            Loc.T("[3] Defender")
        };
        if (player != null && player.SkillUsesRemaining > 0)
            items.Add("[4] " + player.SkillName);
        if (player != null && GameActions.HasUsablePotion(player))
            items.Add(Loc.T("[5] Usar poción"));
        if (player != null && GameActions.HasCombatItem(player, "bomb"))
            items.Add(Loc.T("[6] Bomba"));
        if (player != null && player.PoisonTurnsRemaining > 0 && GameActions.HasCombatItem(player, "antidote"))
            items.Add(Loc.T("[7] Antídoto"));
        items.Add(Loc.T("[8] Huir"));
        return items.ToArray();
    }

    private string[] GetDungeonFloorMenu(Player? player)
    {
        var items = new List<string> { Loc.T("[1] Continuar") };
        if (player != null && GameActions.HasUsablePotion(player))
            items.Add(Loc.T("[4] Usar poción"));
        items.Add(Loc.T("[8] Huir de la mazmorra"));
        return items.ToArray();
    }

    private string[] GetTravelMenu(GameState? gs)
    {
        if (gs == null) return new[] { Loc.T("[Enter] Volver") };
        var items = new List<string>();
        int i = 1;
        foreach (var loc in World.Locations.Where(l => l.Id != gs.CurrentLocationId))
        {
            string marker = loc.IsDungeon ? Loc.T(" (MAZMORRA)") : "";
            items.Add("[" + (i++) + "] " + loc.Name + marker);
        }
        items.Add(Loc.T("[B] Volver"));
        return items.ToArray();
    }

    private string[] GetShopMenu(Player? player) => ShopCatalog.MenuOptions();

    // Helpers

    private static string GetBehaviorLabel(Enemy e) => e.Behavior switch
    {
        EnemyBehavior.Shielded  => Loc.F("Escudo ({0} turnos)", e.ShieldTurns),
        EnemyBehavior.Venomous  => Loc.T("Venenoso"),
        EnemyBehavior.Berserker => e.IsEnraged ? Loc.T("ENFURECIDO") : "Berserker",
        EnemyBehavior.Boss      => e.IsEnraged ? Loc.T("JEFE ENFURECIDO") : Loc.T("JEFE FINAL"),
        _                       => ""
    };

    private static string GetBehaviorIcon(Enemy e) => e.Behavior switch
    {
        EnemyBehavior.Shielded  => "shield",
        EnemyBehavior.Venomous  => "skull",
        EnemyBehavior.Berserker => "bolt",
        EnemyBehavior.Boss      => "crown",
        _                       => "sword"
    };

    private static string GetBehaviorDescription(EnemyBehavior behavior) => behavior switch
    {
        EnemyBehavior.Shielded  => Loc.T("Escudo mágico: reduce el daño los primeros 2 turnos"),
        EnemyBehavior.Venomous  => Loc.T("Ataque venenoso: aplica veneno que daña por turno"),
        EnemyBehavior.Berserker => Loc.T("Enfurece al 50% de HP: aumenta su ataque un 50%"),
        EnemyBehavior.Boss      => Loc.T("JEFE FINAL: carga energía 2 turnos y desata un ataque masivo"),
        _                       => ""
    };
}
