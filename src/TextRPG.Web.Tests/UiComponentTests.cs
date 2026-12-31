using Bunit;
using TextRPG.Core;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using TextRPG.Web.Pages;
using Xunit;

namespace TextRPG.Web.Tests;

/// <summary>Tests de componentes Razor (bUnit) para los flujos que la auditoría detectó sin cubrir.</summary>
public sealed class UiComponentTests : TestContext
{
    [Fact]
    public void TitleScreen_ShowsDailyChallengeBackupAndBestRecord()
    {
        var cut = RenderComponent<TitleScreen>(p => p
            .Add(c => c.HasSavedGame, true)
            .Add(c => c.BestRecord, "Mejor marca: 520 · Hero"));

        Assert.Contains("Reto diario", cut.Markup);
        Assert.Contains("Copia de seguridad", cut.Markup);
        Assert.Contains("Continuar partida", cut.Markup);
        Assert.Contains("Mejor marca: 520", cut.Markup);
    }

    [Fact]
    public void CombatPanel_ShowsSkillAndItems_AndInvokesTheirCallbacks()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.Inventory.Add(ItemCatalog.PotionSmall);
        player.Inventory.Add(ItemCatalog.Bomb);
        player.Inventory.Add(ItemCatalog.Antidote);
        player.PoisonTurnsRemaining = 2;
        var enemy = new Enemy { Name = "Goblin", MaxHp = 30, CurrentHp = 30, Attack = 5 };

        bool skillInvoked = false;
        string? usedItem = null;

        var cut = RenderComponent<CombatPanel>(p => p
            .Add(c => c.Mode, CombatPanel.CombatMode.Fighting)
            .Add(c => c.Player, player)
            .Add(c => c.Enemy, enemy)
            .Add(c => c.OnSkill, () => skillInvoked = true)
            .Add(c => c.OnUseItem, id => usedItem = id));

        Assert.Contains("Embestida", cut.Markup);
        Assert.Contains("Lanzar bomba", cut.Markup);
        Assert.Contains("Antídoto", cut.Markup);
        Assert.Contains("Usar poción", cut.Markup);
        Assert.Contains("Huir", cut.Markup);

        cut.FindAll("button").First(b => b.TextContent.Contains("Embestida")).Click();
        Assert.True(skillInvoked);

        cut.FindAll("button").First(b => b.TextContent.Contains("Lanzar bomba")).Click();
        Assert.Equal("bomb", usedItem);

        cut.FindAll("button").First(b => b.TextContent.Contains("Antídoto")).Click();
        Assert.Equal("antidote", usedItem);
    }

    [Fact]
    public void CombatPanel_HidesSkillWithoutUses_AndShowsDarknessWarning()
    {
        var player = Player.Create("Hero", CharacterClass.Mage);
        player.SkillUsesRemaining = 0;
        player.IsInDarkness = true;
        var enemy = new Enemy { Name = "Goblin", MaxHp = 30, CurrentHp = 30, Attack = 5 };

        var cut = RenderComponent<CombatPanel>(p => p
            .Add(c => c.Mode, CombatPanel.CombatMode.Fighting)
            .Add(c => c.Player, player)
            .Add(c => c.Enemy, enemy));

        Assert.DoesNotContain("Misil arcano", cut.Markup);
        Assert.Contains("Antorcha apagada", cut.Markup);
    }

    [Fact]
    public void InventoryPanel_ShowsQuests_AndEquipsAndUnequips()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.Inventory.Add(ItemCatalog.IronSword);
        int equipped = -1;
        EquipmentSlot? unequipped = null;

        var cut = RenderComponent<InventoryPanel>(p => p
            .Add(c => c.Inventory, player.Inventory)
            .Add(c => c.EquippedItems, player.GetEquippedItems())
            .Add(c => c.Hero, player)
            .Add(c => c.OnEquip, i => equipped = i)
            .Add(c => c.OnUnequip, slot => unequipped = slot));

        Assert.Contains("MISIONES", cut.Markup);
        Assert.Contains("Primera sangre", cut.Markup);

        cut.FindAll("button").First(b => b.TextContent.Contains("Equipar")).Click();
        Assert.Equal(0, equipped);

        player.Equip(ItemCatalog.IronSword);
        cut.SetParametersAndRender(p => p
            .Add(c => c.Inventory, player.Inventory)
            .Add(c => c.EquippedItems, player.GetEquippedItems()));
        cut.FindAll("button").First(b => b.TextContent.Contains("Desequipar")).Click();
        Assert.Equal(EquipmentSlot.Weapon, unequipped);
    }

    [Fact]
    public void ShopPanel_ListsItems_AndInvokesBuyAndSell()
    {
        var player = Player.Create("Hero", CharacterClass.Warrior);
        player.Inventory.Add(ItemCatalog.Antidote);
        int bought = -1;
        int sold = -1;

        var cut = RenderComponent<ShopPanel>(p => p
            .Add(c => c.Player, player)
            .Add(c => c.Inventory, player.Inventory)
            .Add(c => c.OnBuy, i => bought = i)
            .Add(c => c.OnSell, i => sold = i));

        Assert.Contains("Antídoto", cut.Markup);
        Assert.Contains("Vender Antídoto", cut.Markup);

        cut.FindAll("button").First(b => b.TextContent.Contains("Vender Antídoto")).Click();
        Assert.Equal(0, sold);

        cut.FindAll("button").First(b => b.TextContent.Contains("Poción pequeña")).Click();
        Assert.Equal(0, bought);
    }

    [Fact]
    public void SaveTransferPanel_ShowsJson_AndInvokesImport()
    {
        string? imported = null;
        var cut = RenderComponent<SaveTransferPanel>(p => p
            .Add(c => c.Json, "{\"Player\":{}}")
            .Add(c => c.Message, "Listo")
            .Add(c => c.OnImport, json => imported = json));

        Assert.Contains("Copia de seguridad", cut.Markup);
        Assert.Contains("Listo", cut.Markup);
        Assert.Contains("Importar partida", cut.Markup);

        cut.FindAll("button").First(b => b.TextContent.Contains("Importar partida")).Click();
        Assert.Equal("{\"Player\":{}}", imported);
    }

    [Fact]
    public void UiComponents_UseEnglish_WhenLanguageIsEnglish()
    {
        var previous = Loc.Language;
        try
        {
            Loc.SetLanguage(Loc.English);
            var title = RenderComponent<TitleScreen>(p => p.Add(c => c.HasSavedGame, true));
            Assert.Contains("Start Adventure", title.Markup);
            Assert.Contains("Continue game", title.Markup);
            Assert.Contains("Daily challenge", title.Markup);

            var player = Player.Create("Hero", CharacterClass.Warrior);
            player.Inventory.Add(ItemCatalog.PotionSmall);
            var enemy = new Enemy { Name = "Goblin", MaxHp = 30, CurrentHp = 30, Attack = 5 };

            var combat = RenderComponent<CombatPanel>(p => p
                .Add(c => c.Mode, CombatPanel.CombatMode.Fighting)
                .Add(c => c.Player, player)
                .Add(c => c.Enemy, enemy));

            Assert.Contains("Attack", combat.Markup);
            Assert.Contains("Heavy attack", combat.Markup);
            Assert.Contains("Use potion", combat.Markup);
            Assert.Contains("Flee", combat.Markup);
        }
        finally
        {
            Loc.SetLanguage(previous);
        }
    }
}
