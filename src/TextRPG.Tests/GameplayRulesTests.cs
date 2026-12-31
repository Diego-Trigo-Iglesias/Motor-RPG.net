using TextRPG.Core;
using TextRPG.Core.Constants;
using TextRPG.Core.Engine;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using Xunit;

namespace TextRPG.Tests;

/// <summary>Reglas de combate, resolución de victoria/derrota y destinos.</summary>
public sealed class GameplayRulesTests
{
    private readonly CombatEngine _engine = new(new FixedRandom());

    private static Enemy Dummy(int hp = 500, int attack = 5) => new()
    {
        Name = "Muñeco", MaxHp = hp, CurrentHp = hp, Attack = attack, Defense = 0, ExpReward = 0, GoldReward = 0
    };

    [Fact]
    public void ApplyRound_EnemyFalls_DoesNotCounterAttack()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = Dummy(hp: 10, attack: 50);
        var round = new CombatRound(25, 40, false, false, false);

        _engine.ApplyRound(player, enemy, round);

        Assert.Equal(0, enemy.CurrentHp);
        Assert.Equal(player.MaxHp, player.CurrentHp);
    }

    [Fact]
    public void ApplyRound_EnemySurvives_AppliesCounterAttack()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = Dummy(hp: 100, attack: 50);
        var round = new CombatRound(25, 40, false, false, false);

        _engine.ApplyRound(player, enemy, round);

        Assert.Equal(75, enemy.CurrentHp);
        Assert.Equal(player.MaxHp - 40, player.CurrentHp);
    }

    [Fact]
    public void Shielded_DodgedAttack_DealsNothing_AndKeepsTheShield()
    {
        var enemy = Enemy.CreateDungeonEnemy(2, 1);

        Assert.Equal(0, enemy.ApplyDefense(0));
        Assert.Equal(GameConstants.ShieldDuration, enemy.ShieldTurns);

        Assert.Equal(50, enemy.ApplyDefense(100));
        Assert.Equal(GameConstants.ShieldDuration - 1, enemy.ShieldTurns);
        Assert.Equal(50, enemy.ApplyDefense(100));
        Assert.Equal(0, enemy.ShieldTurns);
        Assert.Equal(100, enemy.ApplyDefense(100));
    }

    [Fact]
    public void HeavyAttack_ExposesThePlayer_WhileNormalAttackCanDodge()
    {
        // 9 en el d100: sin esquiva enemiga (9 >= 8) y esquiva del jugador (9 < 10).
        var engine = new CombatEngine(new FixedD100Random(9));
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = Dummy();

        var normal = engine.SimulateRound(player, enemy, PlayerAction.Attack);
        var heavy = engine.SimulateRound(player, enemy, PlayerAction.HeavyAttack);

        Assert.True(normal.PlayerDodged);
        Assert.False(heavy.PlayerDodged);
        Assert.True(heavy.WasHeavyAttack);
    }

    [Fact]
    public void Classes_HaveTheirPassiveBonuses()
    {
        var warrior = Player.Create("W", CharacterClass.Warrior);
        var mage = Player.Create("M", CharacterClass.Mage);
        var rogue = Player.Create("R", CharacterClass.Rogue);

        Assert.Equal(GameConstants.PlayerEvasionChance, warrior.EvasionChance);
        Assert.Equal(GameConstants.PlayerEvasionChance + GameConstants.RogueEvasionBonus, rogue.EvasionChance);
        Assert.Equal(GameConstants.CritChance, warrior.CritChance);
        Assert.Equal(GameConstants.CritChance + GameConstants.MageCritBonus, mage.CritChance);
    }

    [Fact]
    public void ResolveVictory_GrantsRewards_CleansEffects_AndReportsLevelUps()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        gs.Player.PoisonTurnsRemaining = 2;
        gs.Player.PoisonDamagePerTurn = 3;
        var enemy = new Enemy { Name = "Goblin", ExpReward = 100, GoldReward = 30 };

        var reward = GameActions.ResolveVictory(gs, enemy);

        Assert.Equal(1, reward.LevelsGained);
        Assert.Equal(2, gs.Player.Level);
        Assert.Equal(30, reward.GoldGained);
        Assert.Equal(GameConstants.StartingGold + 30 + QuestCatalog.FirstBlood.GoldReward, gs.Player.Gold);
        Assert.Equal(1, gs.TotalVictories);
        Assert.Equal(0, gs.Player.PoisonTurnsRemaining);
        Assert.Contains("first_blood", gs.Player.CompletedQuests);
    }

    [Fact]
    public void ResolveVictory_NeverLeavesTheHeroWithZeroHp()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        gs.Player.CurrentHp = 0;
        var enemy = new Enemy { Name = "Rata", ExpReward = 0, GoldReward = 0 };

        var reward = GameActions.ResolveVictory(gs, enemy);

        Assert.Equal(1, gs.Player.CurrentHp);
        Assert.Equal(0, reward.LevelsGained);
    }

    [Fact]
    public void ResolveDefeat_RevivesInVillage_AndLosesGoldAndDungeonProgress()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        gs.Player.Gold = 41;
        gs.Player.CurrentHp = 0;
        gs.Player.PoisonTurnsRemaining = 2;
        gs.CurrentLocationId = "dungeon";
        gs.DungeonFloor = 3;

        var outcome = GameActions.ResolveDefeat(gs);

        Assert.True(outcome.WasInDungeon);
        Assert.Equal(10, outcome.GoldLost);
        Assert.Equal(31, gs.Player.Gold);
        Assert.Equal("village", gs.CurrentLocationId);
        Assert.False(gs.IsInDungeon);
        Assert.Equal(gs.Player.MaxHp, gs.Player.CurrentHp);
        Assert.Equal(0, gs.Player.PoisonTurnsRemaining);
        Assert.Contains("10", outcome.Message);
    }

    [Fact]
    public void TravelTo_IgnoresUnknownDestinations()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);

        var ok = GameActions.TravelTo(gs, "forest");
        var bad = GameActions.TravelTo(gs, "atlantis");

        Assert.Equal("forest", gs.CurrentLocationId);
        Assert.Contains("Bosque", ok);
        Assert.Contains("no existe", bad);
        Assert.Equal("forest", gs.CurrentLocationId);
    }

    [Fact]
    public void Boss_Intent_AnnouncesTheBreath_WhenItIsAboutToUnleash()
    {
        var boss = Enemy.CreateDungeonEnemy(5, 1);

        Assert.Contains("Cargando", boss.IntentText);
        boss.BossChargeCounter = 0;
        Assert.Contains("Aliento", boss.IntentText);
    }

    [Fact]
    public void EnemyRandom_OnlyUsesTemplatesUnlockedByLevel()
    {
        for (int i = 0; i < 40; i++)
        {
            var enemy = Enemy.Random(1);
            Assert.True(enemy.Name is "Rata Gigante" or "Goblin", enemy.Name);
        }
    }
}

/// <summary>Azar fijo devolviendo siempre el mismo valor (0-99) en las tiradas de porcentaje.</summary>
internal sealed class FixedD100Random : Random
{
    private readonly int _d100;
    public FixedD100Random(int d100) => _d100 = d100;
    public override int Next(int maxValue) => maxValue == 100 ? _d100 : 0;
    public override int Next(int minValue, int maxValue) => minValue;
}
