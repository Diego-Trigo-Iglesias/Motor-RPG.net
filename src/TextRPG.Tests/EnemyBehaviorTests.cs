using TextRPG.Core.Engine;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using Xunit;

namespace TextRPG.Tests;

public sealed class EnemyBehaviorTests
{
    private readonly CombatEngine _engine = new(new FixedRandom());
    private readonly Player _player = Player.Create("Hero", CharacterClass.Warrior);

    [Fact]
    public void Shielded_HalvesDamage_OnlyDuringTwoHits()
    {
        var enemy = Enemy.CreateDungeonEnemy(2, 1);

        Assert.Equal(50, enemy.ApplyDefense(100));
        Assert.Equal(50, enemy.ApplyDefense(100));
        Assert.Equal(100, enemy.ApplyDefense(100));
    }

    [Fact]
    public void Venomous_PoisonsThePlayer_AndPoisonExpires()
    {
        var round = _engine.SimulateRound(_player, Enemy.CreateDungeonEnemy(3, 1), PlayerAction.Attack);

        Assert.Equal(3, round.PoisonDamage);
        Assert.Equal(3, _player.ApplyPoisonDamage());
        Assert.Equal(3, _player.ApplyPoisonDamage());
        Assert.Equal(0, _player.ApplyPoisonDamage());
    }

    [Fact]
    public void Berserker_Enrages_AtHalfHp()
    {
        var enemy = Enemy.CreateDungeonEnemy(4, 1);
        enemy.CheckEnrage();
        Assert.Equal(10, enemy.ApplyOffense(10));

        enemy.CurrentHp = enemy.MaxHp / 2;
        enemy.CheckEnrage();
        Assert.Equal(15, enemy.ApplyOffense(10));
    }

    [Fact]
    public void Boss_WarnsOneRoundBeforeTheBreath_AndTheMessageMatchesTheHit()
    {
        var boss = Enemy.CreateDungeonEnemy(5, 1);
        int baseDamage = boss.Attack - _player.TotalDefense;

        var charging = _engine.SimulateRound(_player, boss, PlayerAction.Attack);
        var warning = _engine.SimulateRound(_player, boss, PlayerAction.Attack);
        var breath = _engine.SimulateRound(_player, boss, PlayerAction.Attack);
        var restart = _engine.SimulateRound(_player, boss, PlayerAction.Attack);

        Assert.Equal(baseDamage / 2, charging.EnemyDamage);
        Assert.Contains("comienza a cargar", charging.BehaviorMessage);

        Assert.Equal(baseDamage / 2, warning.EnemyDamage);
        Assert.Contains("PREPARA TU DEFENSA", warning.BehaviorMessage);
        Assert.False(warning.BossIsUnleashing);

        Assert.Equal(baseDamage * 3, breath.EnemyDamage);
        Assert.Contains("ALIENTO", breath.BehaviorMessage);
        Assert.True(breath.BossIsUnleashing);

        Assert.Equal(baseDamage / 2, restart.EnemyDamage);
    }

    [Fact]
    public void Boss_EnragedAt30Percent_HitsHarderInTheWholeCycle()
    {
        var boss = Enemy.CreateDungeonEnemy(5, 1);
        boss.CurrentHp = (int)(boss.MaxHp * 0.3);
        boss.CheckEnrage();

        Assert.True(boss.IsEnraged);
        Assert.Equal(75, boss.ApplyOffense(100)); // cargando: 100 / 2 * 1,5
        boss.BossChargeCounter = 0;
        Assert.Equal(450, boss.ApplyOffense(100)); // aliento: 100 * 3 * 1,5
        Assert.True(_engine.SimulateRound(_player, boss, PlayerAction.Attack).EnemyIsEnraged);
    }
}
