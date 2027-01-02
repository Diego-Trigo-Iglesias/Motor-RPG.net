using TextRPG.Core;
using TextRPG.Core.Constants;
using TextRPG.Core.Engine;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using TextRPG.Core.PixelArt;
using TextRPG.Core.SaveSystem;
using Xunit;

namespace TextRPG.Tests;

/// <summary>Regresiones de la auditoría 1.9.1: partidas que se saltaban pisos y reglas de combate que no cuadraban con el registro.</summary>
public sealed class SaveAndCombatFixesTests
{
    private readonly CombatEngine _engine = new(new FixedRandom());

    [Fact]
    public void DungeonCombat_StaysPendingUntilWon_SoReloadingCannotSkipTheFloor()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);

        GameActions.EnterDungeon(gs);
        Assert.True(gs.DungeonCombatPending);

        var enemy = GameActions.CreateDungeonEnemy(gs);
        GameActions.ResolveVictory(gs, enemy);
        Assert.False(gs.DungeonCombatPending);

        GameActions.AdvanceDungeonFloor(gs);
        Assert.True(gs.DungeonCombatPending);

        GameActions.ExitDungeon(gs);
        Assert.False(gs.DungeonCombatPending);
    }

    [Fact]
    public void ResumeDungeonEnemy_DoesNotChargeTheTorchTwice()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);
        GameActions.CreateDungeonEnemy(gs);
        int torchInCombat = gs.DungeonTorch;
        gs.Player.SkillUsesRemaining = 0;

        var resumed = GameActions.ResumeDungeonEnemy(gs);

        Assert.Equal(torchInCombat, gs.DungeonTorch);
        Assert.Equal(resumed.MaxHp, resumed.CurrentHp);
        Assert.Equal(GameConstants.SkillUsesPerCombat, gs.Player.SkillUsesRemaining);
    }

    [Fact]
    public void Normalize_KeepsAnEmptyTorch_InCurrentSaves()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);
        gs.DungeonTorch = 0;

        SaveMigrations.Normalize(gs);

        Assert.Equal(0, gs.DungeonTorch);
    }

    [Fact]
    public void Berserker_IsEnraged_AsSoonAsTheBlowThatCrossesHalfHpLands()
    {
        var player = Player.Create("Mago", CharacterClass.Mage);
        var berserker = Enemy.CreateDungeonEnemy(4, 1);
        berserker.CurrentHp = berserker.MaxHp / 2 + 1;

        var round = _engine.SimulateRound(player, berserker, PlayerAction.ClassSkill);
        _engine.ApplyRound(player, berserker, round);

        Assert.True(berserker.IsEnraged);
    }

    [Fact]
    public void Berserker_AlreadyUnderHalfHp_HitsEnragedInThatSameRound()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        int calmDamage = _engine.SimulateRound(player, Enemy.CreateDungeonEnemy(4, 1), PlayerAction.Attack).EnemyDamage;
        var berserker = Enemy.CreateDungeonEnemy(4, 1);
        berserker.CurrentHp = berserker.MaxHp / 2;

        var round = _engine.SimulateRound(player, berserker, PlayerAction.Attack);

        Assert.True(round.EnemyIsEnraged);
        Assert.Equal((int)(calmDamage * GameConstants.EnrageAttackMultiplier), round.EnemyDamage);
    }

    [Fact]
    public void Bomb_ThatCrossesHalfHp_EnragesTheBerserkerAtOnce()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.Inventory.Add(ItemCatalog.Bomb);
        var berserker = Enemy.CreateDungeonEnemy(4, 1);
        berserker.CurrentHp = berserker.MaxHp / 2 + 1;

        Assert.True(GameActions.UseCombatItem(player, berserker, ItemCatalog.Bomb.Id).Used);

        Assert.True(berserker.IsAlive);
        Assert.True(berserker.IsEnraged);
    }

    [Fact]
    public void WarriorSkill_SpendsTheShield_LikeAnyOtherBlow()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var shielded = Enemy.CreateDungeonEnemy(2, 1);

        var round = _engine.SimulateRound(player, shielded, PlayerAction.ClassSkill);

        Assert.True(round.EnemyStunned);
        Assert.Equal(GameConstants.ShieldDuration - 1, shielded.ShieldTurns);
    }

    [Fact]
    public void VenomousEnemy_ThatDiesThisRound_DoesNotPoison()
    {
        var player = Player.Create("Mago", CharacterClass.Mage);
        var spider = Enemy.CreateDungeonEnemy(3, 1);
        spider.CurrentHp = 1;

        var round = _engine.SimulateRound(player, spider, PlayerAction.ClassSkill);

        Assert.Equal(0, round.PoisonDamage);
        Assert.Equal(0, player.PoisonTurnsRemaining);
    }

    [Fact]
    public void HealingAtFullHp_CostsNothing()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        var player = gs.Player;
        player.Gold = 100;
        player.Inventory.Add(ItemCatalog.PotionSmall);
        var enemy = Enemy.CreateDungeonEnemy(1, 1);

        Assert.False(GameActions.Heal(player).Success);
        Assert.False(GameActions.UsePotion(player).Used);
        Assert.False(GameActions.UseCombatItem(player, enemy, ItemCatalog.PotionSmall.Id).Used);

        Assert.Equal(100, player.Gold);
        Assert.Single(player.Inventory);
    }

    [Fact]
    public void DungeonEnemies_GetTheirOwnSprite_InBothLanguages()
    {
        Assert.Same(EnemySprites.Skeleton, EnemySprites.ForName("Araña Venenosa"));
        Assert.Same(EnemySprites.Skeleton, EnemySprites.ForName("Venomous Spider"));
        Assert.Same(EnemySprites.Orc, EnemySprites.ForName("Berserker del Abismo"));
        Assert.Same(EnemySprites.Orc, EnemySprites.ForName("Abyssal Berserker"));
        Assert.Same(EnemySprites.Goblin, EnemySprites.ForName("Escudado Maldito"));
    }

    [Fact]
    public void EveryDungeonFloor_ShowsADifferentSprite()
    {
        var sprites = Enumerable.Range(1, GameConstants.DungeonFloorCount)
            .Select(floor => EnemySprites.ForName(Enemy.CreateDungeonEnemy(floor, 1).Name));

        Assert.Equal(GameConstants.DungeonFloorCount, sprites.Distinct().Count());
    }
}
