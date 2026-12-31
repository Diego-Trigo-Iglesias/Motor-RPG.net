using TextRPG.Core;
using TextRPG.Core.Constants;
using TextRPG.Core.Engine;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using TextRPG.Core.SaveSystem;
using Xunit;

namespace TextRPG.Tests;

/// <summary>Reglas de la hoja de ruta 1.2.0: habilidades, botín, misiones, antorcha, salas y migraciones.</summary>
public sealed class RoadmapFeaturesTests
{
    private readonly CombatEngine _engine = new(new FixedRandom());

    private static Enemy Dummy(int hp = 500, int attack = 50, int defense = 0) => new()
    {
        Name = "Muñeco", MaxHp = hp, CurrentHp = hp, Attack = attack, Defense = defense,
        ExpReward = 0, GoldReward = 0
    };

    // ── Habilidades de clase ──────────────────────────────────────────────

    [Fact]
    public void WarriorSkill_StunsTheEnemy_AndConsumesTheUse()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = Dummy();

        var round = _engine.SimulateRound(player, enemy, PlayerAction.ClassSkill);

        Assert.True(round.WasClassSkill);
        Assert.Equal("Embestida", round.SkillName);
        Assert.True(round.EnemyStunned);
        Assert.Equal(0, round.EnemyDamage);
        Assert.False(round.EnemyDodged);
        Assert.False(round.IsCritical);
        Assert.Equal(15, round.PlayerDamage);
        Assert.Equal(0, player.SkillUsesRemaining);
    }

    [Fact]
    public void ClassSkill_WithoutUses_BehavesAsNormalAttack()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = Dummy();

        _engine.SimulateRound(player, enemy, PlayerAction.ClassSkill);
        var second = _engine.SimulateRound(player, enemy, PlayerAction.ClassSkill);

        Assert.False(second.WasClassSkill);
        Assert.Equal("", second.SkillName);
        Assert.False(second.EnemyStunned);
        Assert.True(second.EnemyDamage > 0);
        Assert.Equal(0, player.SkillUsesRemaining);
    }

    [Fact]
    public void MageSkill_IgnoresShield_AndDealsFixedDamage()
    {
        var player = Player.Create("Mago", CharacterClass.Mage);
        var enemy = Dummy(defense: 999);
        enemy.Behavior = EnemyBehavior.Shielded;
        enemy.ResetBehavior();

        var round = _engine.SimulateRound(player, enemy, PlayerAction.ClassSkill);

        Assert.True(round.WasClassSkill);
        Assert.Equal("Misil arcano", round.SkillName);
        Assert.True(round.IgnoredShield);
        Assert.False(round.EnemyDodged);
        Assert.False(round.IsCritical);
        Assert.Equal(player.TotalAttack + GameConstants.MageSkillBonusDamage, round.PlayerDamage);
        Assert.Equal(GameConstants.ShieldDuration, enemy.ShieldTurns);
    }

    [Fact]
    public void RogueSkill_IsAGuaranteedCrit_ThatIgnoresTheShield()
    {
        var player = Player.Create("Pícaro", CharacterClass.Rogue);
        var enemy = Dummy(attack: 1);
        enemy.Behavior = EnemyBehavior.Shielded;
        enemy.ResetBehavior();

        var round = _engine.SimulateRound(player, enemy, PlayerAction.ClassSkill);

        Assert.True(round.WasClassSkill);
        Assert.Equal("Puñalada trapera", round.SkillName);
        Assert.True(round.IgnoredShield);
        Assert.True(round.IsCritical);
        Assert.False(round.EnemyDodged);
        Assert.Equal((int)(player.TotalAttack * GameConstants.CritMultiplier), round.PlayerDamage);
        Assert.Equal(GameConstants.ShieldDuration, enemy.ShieldTurns);
    }

    [Fact]
    public void Darkness_ReducesPlayerDamage_ToThreeQuarters()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = Dummy(defense: 0, attack: 1);

        var lit = _engine.SimulateRound(player, enemy, PlayerAction.Attack);
        player.IsInDarkness = true;
        var dark = _engine.SimulateRound(player, enemy, PlayerAction.Attack);

        Assert.Equal(15, lit.PlayerDamage);
        Assert.Equal((int)(15 * GameConstants.DarknessAttackMultiplier), dark.PlayerDamage);
    }

    [Fact]
    public void ClearStatusEffects_ResetsSkillUsesDarknessAndDefense()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.SkillUsesRemaining = 0;
        player.IsInDarkness = true;
        player.IsDefending = true;
        player.PoisonTurnsRemaining = 2;

        player.ClearStatusEffects();

        Assert.Equal(GameConstants.SkillUsesPerCombat, player.SkillUsesRemaining);
        Assert.False(player.IsInDarkness);
        Assert.False(player.IsDefending);
        Assert.Equal(0, player.PoisonTurnsRemaining);
    }

    // ── Botín, misiones y salas ───────────────────────────────────────────

    [Fact]
    public void ResolveVictory_DropsLoot_AndCompletesFirstBlood()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);

        var reward = GameActions.ResolveVictory(gs, Dummy(), new FixedD100Random(0));

        Assert.NotNull(reward.Loot);
        Assert.Equal("potion_small", reward.Loot!.Id);
        Assert.Contains(gs.Player.Inventory, i => i.Id == "potion_small");
        Assert.Contains("first_blood", gs.Player.CompletedQuests);
        Assert.Contains(reward.QuestsCompleted!, q => q.Id == "first_blood");
        Assert.Equal(GameConstants.StartingGold + QuestCatalog.FirstBlood.GoldReward, gs.Player.Gold);
    }

    [Fact]
    public void ResolveVictory_WithoutLootRoll_DropsNothing()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);

        var reward = GameActions.ResolveVictory(gs, Dummy(), new FixedD100Random(99));

        Assert.Null(reward.Loot);
        Assert.Empty(gs.Player.Inventory);
        Assert.Equal(GameConstants.StartingGold + QuestCatalog.FirstBlood.GoldReward, gs.Player.Gold);
    }

    [Fact]
    public void ResolveVictory_Boss_AlwaysDropsALargePotion()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);
        gs.DungeonFloor = GameConstants.DungeonFloorCount;
        var boss = new Enemy { Name = "Jefe", Behavior = EnemyBehavior.Boss, GoldReward = 0, ExpReward = 0 };

        var reward = GameActions.ResolveVictory(gs, boss, new FixedD100Random(99));

        Assert.NotNull(reward.Loot);
        Assert.Equal("potion_large", reward.Loot!.Id);
    }

    [Fact]
    public void ResolveVictory_EliteRoom_MultipliesGoldAndExperience()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);
        GameActions.AdvanceDungeonFloor(gs);
        gs.DungeonRoom = DungeonRoomType.Elite;
        var enemy = new Enemy { Name = "Élite", GoldReward = 10, ExpReward = 20 };

        var reward = GameActions.ResolveVictory(gs, enemy, new FixedD100Random(99));

        Assert.Equal(15, reward.GoldGained);
        Assert.Equal(30, reward.ExpGained);
    }

    [Fact]
    public void Quests_AreGrantedOnlyOnce()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);

        GameActions.ResolveVictory(gs, Dummy(), new FixedD100Random(99));
        int goldAfterFirst = gs.Player.Gold;
        var second = GameActions.ResolveVictory(gs, Dummy(), new FixedD100Random(99));

        Assert.Empty(second.QuestsCompleted!);
        Assert.Equal(goldAfterFirst, gs.Player.Gold);
        Assert.Single(gs.Player.CompletedQuests);
    }

    [Fact]
    public void DungeonCrawlerQuest_GrantsAPotion_WhenReachingFloorThree()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);
        GameActions.AdvanceDungeonFloor(gs);
        GameActions.AdvanceDungeonFloor(gs);

        var completed = GameActions.CheckQuests(gs);

        Assert.Contains(completed, q => q.Id == "dungeon_crawler");
        Assert.Contains(gs.Player.Inventory, i => i.Id == "potion_large");
        Assert.Empty(GameActions.CheckQuests(gs));
    }

    [Fact]
    public void SetVictory_CompletesDragonSlayer_AndRewardsGold()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        gs.TotalVictories = 1;
        gs.Player.CompletedQuests.Add("first_blood");
        gs.Player.Gold = 10;

        var quests = GameActions.SetVictory(gs);

        Assert.True(gs.HasWon);
        Assert.Contains(quests, q => q.Id == "dragon_slayer");
        Assert.Equal(210, gs.Player.Gold);
        Assert.False(gs.IsInDungeon);
    }

    // ── Consumibles, venta y equipamiento ─────────────────────────────────

    [Fact]
    public void UseCombatItem_Bomb_DealsDirectDamage_AndIsConsumed()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.Inventory.Add(ItemCatalog.Bomb);
        var enemy = Dummy(hp: 50);

        var result = GameActions.UseCombatItem(player, enemy, "bomb");

        Assert.True(result.Used);
        Assert.Equal(30, result.DamageDealt);
        Assert.Equal(20, enemy.CurrentHp);
        Assert.Empty(player.Inventory);
        Assert.Contains("Bomba", result.Message);
    }

    [Fact]
    public void UseCombatItem_Antidote_OnlyConsumesIfPoisoned()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.Inventory.Add(ItemCatalog.Antidote);
        var enemy = Dummy();

        var unneeded = GameActions.UseCombatItem(player, enemy, "antidote");
        Assert.False(unneeded.Used);
        Assert.Single(player.Inventory);

        player.PoisonTurnsRemaining = 2;
        player.PoisonDamagePerTurn = 3;
        var used = GameActions.UseCombatItem(player, enemy, "antidote");

        Assert.True(used.Used);
        Assert.Equal(0, player.PoisonTurnsRemaining);
        Assert.Equal(0, player.PoisonDamagePerTurn);
        Assert.Empty(player.Inventory);
    }

    [Fact]
    public void SellItem_GivesHalfPrice_AndRemovesTheItem()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.Inventory.Add(new Item { Id = "trasto", Name = "Trasto", Price = 31 });
        int goldBefore = player.Gold;

        var result = GameActions.SellItem(player, 0);

        Assert.True(result.Success);
        Assert.Equal(15, result.GoldGained);
        Assert.Equal(goldBefore + 15, player.Gold);
        Assert.Empty(player.Inventory);
        Assert.False(GameActions.SellItem(player, 0).Success);
    }

    [Fact]
    public void EquipFromInventory_AndUnequipSlot_MoveItemsBetweenSlots()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.Inventory.Add(ItemCatalog.IronSword);
        int baseAttack = player.Attack;

        var equipped = GameActions.EquipFromInventory(player, 0);

        Assert.True(equipped.Success);
        Assert.Equal("sword_iron", player.EquippedWeapon?.Id);
        Assert.Equal(baseAttack + 6, player.TotalAttack);
        Assert.Empty(player.Inventory);

        var unequipped = GameActions.UnequipSlot(player, EquipmentSlot.Weapon);

        Assert.True(unequipped.Success);
        Assert.Null(player.EquippedWeapon);
        Assert.Contains(player.Inventory, i => i.Id == "sword_iron");
    }

    // ── Antorcha y salas de la mazmorra ───────────────────────────────────

    [Fact]
    public void DungeonRoomChoices_AreDeterministic_AndEmptyOnFirstAndBossFloors()
    {
        var a = GameActions.CreatePlayer("A", CharacterClass.Warrior, seed: 4242);
        var b = GameActions.CreatePlayer("B", CharacterClass.Mage, seed: 4242);

        Assert.Empty(GameActions.GetDungeonRoomChoices(a, 1));
        Assert.Empty(GameActions.GetDungeonRoomChoices(a, GameConstants.DungeonFloorCount));

        for (int floor = 2; floor < GameConstants.DungeonFloorCount; floor++)
        {
            var choicesA = GameActions.GetDungeonRoomChoices(a, floor);
            var choicesB = GameActions.GetDungeonRoomChoices(b, floor);
            Assert.Equal(2, choicesA.Length);
            Assert.NotEqual(choicesA[0], choicesA[1]);
            Assert.Equal(choicesA, choicesB);
        }
    }

    [Fact]
    public void ChooseDungeonRoom_Rest_HealsAndRestoresTorch()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);
        gs.DungeonTorch = 20;
        gs.Player.CurrentHp = 10;

        var message = GameActions.ChooseDungeonRoom(gs, DungeonRoomType.Rest);

        Assert.Equal(40, gs.Player.CurrentHp);
        Assert.Equal(45, gs.DungeonTorch);
        Assert.Equal(DungeonRoomType.Rest, gs.DungeonRoom);
        Assert.Contains("30 HP", message);
    }

    [Fact]
    public void ChooseDungeonRoom_Treasure_GivesGoldDependingOnTheFloor()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);
        GameActions.AdvanceDungeonFloor(gs); // piso 2
        int goldBefore = gs.Player.Gold;

        GameActions.ChooseDungeonRoom(gs, DungeonRoomType.Treasure);

        Assert.Equal(goldBefore + GameConstants.TreasureBaseGold + 2 * GameConstants.TreasureGoldPerFloor, gs.Player.Gold);
    }

    [Fact]
    public void CreateDungeonEnemy_Elite_ScalesStatsAndName()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);
        GameActions.AdvanceDungeonFloor(gs); // piso 2
        var baseline = Enemy.CreateDungeonEnemy(2, 1);
        gs.DungeonRoom = DungeonRoomType.Elite;

        var elite = GameActions.CreateDungeonEnemy(gs);

        Assert.StartsWith("Élite · ", elite.Name);
        Assert.Equal((int)Math.Round(baseline.MaxHp * GameConstants.EliteEnemyScale), elite.MaxHp);
        Assert.Equal(elite.MaxHp, elite.CurrentHp);
        Assert.Equal((int)Math.Round(baseline.Attack * GameConstants.EliteEnemyScale), elite.Attack);
        Assert.Equal((int)Math.Round(baseline.Defense * GameConstants.EliteEnemyScale), elite.Defense);
    }

    [Fact]
    public void CreateDungeonEnemy_ConsumesTorch_AndDarknessFallsWhenEmpty()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);

        GameActions.CreateDungeonEnemy(gs);
        Assert.Equal(GameConstants.MaxTorch - GameConstants.TorchPerCombat, gs.DungeonTorch);
        Assert.False(gs.Player.IsInDarkness);

        gs.DungeonTorch = 5;
        GameActions.CreateDungeonEnemy(gs);
        Assert.Equal(0, gs.DungeonTorch);
        Assert.True(gs.Player.IsInDarkness);
    }

    [Fact]
    public void AdvanceDungeonFloor_ConsumesTorch_AndTracksBestFloor()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        GameActions.EnterDungeon(gs);

        GameActions.AdvanceDungeonFloor(gs);
        Assert.Equal(GameConstants.MaxTorch - GameConstants.TorchPerFloor, gs.DungeonTorch);
        Assert.Equal(2, gs.DungeonBestFloor);

        GameActions.AdvanceDungeonFloor(gs);
        Assert.Equal(GameConstants.MaxTorch - 2 * GameConstants.TorchPerFloor, gs.DungeonTorch);
        Assert.Equal(3, gs.DungeonBestFloor);
    }

    // ── Semilla, reto diario, puntuación, versión y migraciones ───────────

    [Fact]
    public void CreatePlayer_WithSeedAndDailyFlag_IsDeterministic()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Mage, seed: 1234, daily: true);

        Assert.Equal(1234, gs.Seed);
        Assert.True(gs.IsDailyChallenge);
        Assert.Equal(GameState.CurrentSchemaVersion, gs.SchemaVersion);
        Assert.Equal(20261231, GameActions.GetDailySeed(new DateTime(2026, 12, 31)));
        Assert.NotEqual(0, GameActions.CreatePlayer("Hero", CharacterClass.Warrior).Seed);
    }

    [Fact]
    public void ComputeScore_GrowsWithProgress()
    {
        var gs = GameActions.CreatePlayer("Hero", CharacterClass.Warrior, seed: 1);
        int fresh = GameActions.ComputeScore(gs);

        gs.Player.Level = 3;
        gs.TotalVictories = 5;
        gs.DungeonBestFloor = 2;
        gs.Player.Gold = 500;
        gs.HasWon = true;

        Assert.Equal(1000, GameActions.ComputeScore(gs));
        Assert.True(GameActions.ComputeScore(gs) > fresh);
    }

    [Fact]
    public void SaveMigrations_NormalizesOldSaves()
    {
        static GameState Legacy() 
        {
            var gs = new GameState
            {
                Player = Player.Create("Viejo", CharacterClass.Warrior),
                CurrentLocationId = "dungeon",
                DungeonFloor = 2,
                CreatedAt = new DateTime(2026, 1, 2, 3, 4, 5, DateTimeKind.Utc),
                SchemaVersion = 1
            };
            gs.Player.Inventory = null!;
            gs.Player.CompletedQuests = null!;
            gs.Player.SkillUsesRemaining = 0;
            gs.DungeonTorch = 0;
            return gs;
        }

        var first = SaveMigrations.Normalize(Legacy());
        var second = SaveMigrations.Normalize(Legacy());

        Assert.NotEqual(0, first.Seed);
        Assert.Equal(first.Seed, second.Seed);
        Assert.Equal(GameConstants.MaxTorch, first.DungeonTorch);
        Assert.Equal(GameConstants.SkillUsesPerCombat, first.Player.SkillUsesRemaining);
        Assert.NotNull(first.Player.Inventory);
        Assert.NotNull(first.Player.CompletedQuests);
        Assert.Equal(GameState.CurrentSchemaVersion, first.SchemaVersion);
        Assert.Equal(2, first.DungeonBestFloor);
        Assert.Equal(DungeonRoomType.Normal, first.DungeonRoom);
    }

    [Fact]
    public void SaveManager_Load_MigratesLegacyJson()
    {
        var dir = Path.Combine(Path.GetTempPath(), "TextRPG_Legacy_" + Guid.NewGuid());
        Directory.CreateDirectory(dir);
        try
        {
            const string json = "{\"Player\":{\"Name\":\"Viejo\",\"Class\":0,\"Level\":1,\"Experience\":0,\"MaxHp\":120,\"CurrentHp\":80,\"Attack\":15,\"Defense\":10,\"Gold\":5,\"Inventory\":null,\"CompletedQuests\":null},\"CurrentLocationId\":\"dungeon\",\"DungeonFloor\":2}";
            File.WriteAllText(Path.Combine(dir, "legacy.json"), json);
            var manager = new SaveManager(dir);

            var loaded = manager.Load("legacy");

            Assert.NotNull(loaded);
            Assert.NotEqual(0, loaded!.Seed);
            Assert.Equal(GameConstants.MaxTorch, loaded.DungeonTorch);
            Assert.NotNull(loaded.Player.Inventory);
            Assert.Empty(loaded.Player.Inventory);
            Assert.NotNull(loaded.Player.CompletedQuests);
            Assert.Equal(GameState.CurrentSchemaVersion, loaded.SchemaVersion);
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }

    [Fact]
    public void ItemCatalog_NewConsumables_HaveStatsAndText()
    {
        Assert.Equal("antidote", ItemCatalog.Antidote.Id);
        Assert.True(ItemCatalog.Antidote.CuresPoison);
        Assert.Equal("Cura veneno", ItemCatalog.Antidote.ToStatString());
        Assert.Contains("Cura el veneno", ItemCatalog.Antidote.ToDetailString());

        Assert.Equal("bomb", ItemCatalog.Bomb.Id);
        Assert.Equal(30, ItemCatalog.Bomb.DirectDamage);
        Assert.Equal("30 daño", ItemCatalog.Bomb.ToStatString());
        Assert.Contains("30 daño directo", ItemCatalog.Bomb.ToDetailString());

        Assert.Contains(ShopCatalog.Items, i => i.Id == "antidote");
        Assert.Contains(ShopCatalog.Items, i => i.Id == "bomb");
        Assert.Equal(7, ShopCatalog.Items.Length);
        Assert.Equal("bomb", ItemCatalog.GetById("bomb").Id);
    }
}
