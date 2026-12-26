using TextRPG.Core;
using TextRPG.Core.Constants;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using Xunit;

namespace TextRPG.Tests;

public sealed class GameActionsTests
{
    private readonly GameState _state = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);

    private Player Player => _state.Player;

    private static int ShopIndex(string id) => Array.FindIndex(ShopCatalog.Items, item => item.Id == id);

    [Fact]
    public void BuyItem_WithoutEnoughGold_ChangesNothing()
    {
        Player.Gold = 59;

        var result = GameActions.BuyItem(Player, ShopIndex("sword_iron"));

        Assert.False(result.Success);
        Assert.Equal(59, Player.Gold);
        Assert.Null(Player.EquippedWeapon);
    }

    [Fact]
    public void BuyItem_EquipsAndKeepsThePreviousWeapon()
    {
        var oldSword = new Item { Id = "old", Name = "Espada vieja", Type = ItemType.Weapon, AttackBonus = 1 };
        Player.Equip(oldSword);
        Player.Gold = 60;
        int attack = Player.Attack;

        var result = GameActions.BuyItem(Player, ShopIndex("sword_iron"));

        Assert.True(result.Success);
        Assert.Equal(0, Player.Gold);
        Assert.Equal(attack + 6, Player.TotalAttack);
        Assert.Same(oldSword, Assert.Single(Player.Inventory));
    }

    [Fact]
    public void Unequip_ReturnsTheItemToTheInventory()
    {
        Player.Equip(ItemCatalog.LightArmor);
        Player.Unequip(EquipmentSlot.Armor);

        Assert.Null(Player.EquippedArmor);
        Assert.Equal("armor_light", Assert.Single(Player.Inventory).Id);
    }

    [Fact]
    public void UsePotion_HealsAndConsumesIt()
    {
        Assert.False(GameActions.UsePotion(Player).Used);

        Player.Inventory.Add(ItemCatalog.PotionSmall);
        Player.CurrentHp = 50;

        Assert.True(GameActions.UsePotion(Player).Used);
        Assert.Equal(80, Player.CurrentHp);
        Assert.Empty(Player.Inventory);
    }

    [Fact]
    public void Dungeon_StopsAtTheBossFloor_AndExitResetsProgress()
    {
        Assert.False(GameActions.AdvanceDungeonFloor(_state)); // fuera de la mazmorra

        GameActions.EnterDungeon(_state);
        Assert.Equal(1, _state.DungeonFloor);

        Assert.True(GameActions.AdvanceDungeonFloor(_state));
        Assert.True(GameActions.AdvanceDungeonFloor(_state));
        Assert.True(GameActions.AdvanceDungeonFloor(_state));
        Assert.False(GameActions.AdvanceDungeonFloor(_state)); // llega al jefe
        Assert.False(GameActions.AdvanceDungeonFloor(_state)); // y no pasa de ahí
        Assert.Equal(GameConstants.DungeonFloorCount, _state.DungeonFloor);

        GameActions.ExitDungeon(_state);
        Assert.False(_state.IsInDungeon);
        Assert.Equal("village", _state.CurrentLocationId);
    }
}
