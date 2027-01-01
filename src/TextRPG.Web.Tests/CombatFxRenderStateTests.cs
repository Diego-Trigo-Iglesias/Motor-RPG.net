using System.Text.Json;
using TextRPG.Core;
using TextRPG.Core.Engine;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using TextRPG.Web.Rendering;
using Xunit;

namespace TextRPG.Web.Tests;

/// <summary>Tests del estado de animación de combate 1.6.0 que consume canvasRenderer.js.</summary>
public sealed class CombatFxRenderStateTests
{
    private static JsonElement Render(Player player, Enemy enemy, CombatRound round, int roundNum = 1)
    {
        var renderer = new WebRenderer();
        renderer.PrintCombatHeader(player, enemy);
        renderer.PrintCombatRound(player, enemy, round, roundNum);
        var state = renderer.GetRenderState(player, enemy, null);
        string json = JsonSerializer.Serialize(state);
        using var doc = JsonDocument.Parse(json);
        return doc.RootElement.GetProperty("animations").Clone();
    }

    private static CombatRound Round(int toEnemy, int toPlayer, bool crit = false, bool enemyDodged = false, bool playerDodged = false)
        => new(PlayerDamage: toEnemy, EnemyDamage: toPlayer, PlayerDodged: playerDodged, EnemyDodged: enemyDodged, IsCritical: crit);

    [Fact]
    public void ClassSkill_ExposesSkillAction_PlayerClass_AndFlags()
    {
        var player = Player.Create("Hero", CharacterClass.Rogue);
        var enemy = new Enemy { Name = "Dragón Ancestral", MaxHp = 120, CurrentHp = 50, Attack = 10, Behavior = EnemyBehavior.Boss };
        var round = Round(33, 0, crit: true) with
        {
            WasClassSkill = true,
            SkillName = "Puñalada trapera",
            EnemyStunned = true,
            IgnoredShield = true,
            EnemyIsEnraged = true
        };

        var anim = Render(player, enemy, round);

        Assert.Equal("skill", anim.GetProperty("action").GetString());
        Assert.Equal("Rogue", anim.GetProperty("playerClass").GetString());
        Assert.Equal("Puñalada trapera", anim.GetProperty("skillName").GetString());
        Assert.True(anim.GetProperty("isCritical").GetBoolean());
        Assert.True(anim.GetProperty("enemyStunned").GetBoolean());
        Assert.True(anim.GetProperty("ignoredShield").GetBoolean());
        Assert.True(anim.GetProperty("enemyEnraged").GetBoolean());
        Assert.Equal(33, anim.GetProperty("damageToEnemy").GetInt32());
        Assert.Equal("Boss", anim.GetProperty("enemyBehavior").GetString());
    }

    [Fact]
    public void HeavyAttack_And_Defend_AreDistinguished()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = new Enemy { Name = "Goblin", MaxHp = 30, CurrentHp = 30, Attack = 5 };

        var heavy = Render(player, enemy, Round(18, 4) with { WasHeavyAttack = true });
        Assert.Equal("heavy", heavy.GetProperty("action").GetString());
        Assert.Equal("Warrior", heavy.GetProperty("playerClass").GetString());
        Assert.False(heavy.GetProperty("defending").GetBoolean());

        var defend = Render(player, enemy, Round(0, 3) with { PlayerDefended = true });
        Assert.Equal("defend", defend.GetProperty("action").GetString());
        Assert.True(defend.GetProperty("defending").GetBoolean());
        Assert.Equal(3, defend.GetProperty("damageToPlayer").GetInt32());
    }

    [Fact]
    public void DodgeAndShieldStates_AreReported()
    {
        var player = Player.Create("Hero", CharacterClass.Mage);
        var enemy = new Enemy { Name = "Goblin", MaxHp = 30, CurrentHp = 30, Attack = 5, Behavior = EnemyBehavior.Shielded, ShieldTurns = 2 };
        var round = new CombatRound(PlayerDamage: 0, EnemyDamage: 0, PlayerDodged: true, EnemyDodged: true, IsCritical: false, ShieldActive: true);

        var anim = Render(player, enemy, round);

        Assert.Equal("attack", anim.GetProperty("action").GetString());
        Assert.Equal("Mage", anim.GetProperty("playerClass").GetString());
        Assert.True(anim.GetProperty("enemyDodged").GetBoolean());
        Assert.True(anim.GetProperty("playerDodged").GetBoolean());
        Assert.True(anim.GetProperty("shieldActive").GetBoolean());
        Assert.Equal(0, anim.GetProperty("damageToEnemy").GetInt32());
        Assert.Equal(0, anim.GetProperty("damageToPlayer").GetInt32());
        Assert.Equal("Shielded", anim.GetProperty("enemyBehavior").GetString());
    }

    [Fact]
    public void BossUnleashing_And_KilledEnemy_AreReflectedInState()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = new Enemy { Name = "Dragón Ancestral", MaxHp = 120, CurrentHp = 0, Attack = 10, Behavior = EnemyBehavior.Boss };
        var round = new CombatRound(PlayerDamage: 40, EnemyDamage: 0, PlayerDodged: false, EnemyDodged: false, IsCritical: true, BossIsUnleashing: true);

        var renderer = new WebRenderer();
        renderer.PrintCombatHeader(player, enemy);
        renderer.PrintCombatRound(player, enemy, round, 2);
        var state = renderer.GetRenderState(player, enemy, null);
        string json = JsonSerializer.Serialize(state);
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        var anim = root.GetProperty("animations");

        Assert.True(anim.GetProperty("bossUnleashing").GetBoolean());
        Assert.Equal(40, anim.GetProperty("damageToEnemy").GetInt32());
        Assert.Equal(0, root.GetProperty("enemyHpBar").GetProperty("current").GetInt32());
        Assert.Equal(2, root.GetProperty("combatRound").GetInt32());
    }
}
