using Bunit;
using Microsoft.AspNetCore.Components;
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

    [Fact]
    public void TitleAndCombat_UseVectorIcons_WithoutEmoji()
    {
        var title = RenderComponent<TitleScreen>(p => p.Add(c => c.HasSavedGame, true));
        Assert.Contains("<svg", title.Markup);
        Assert.Contains("class=\"icon", title.Markup);
        Assert.DoesNotContain("⚠", title.Markup);
        Assert.DoesNotContain("★", title.Markup);

        var player = Player.Create("Hero", CharacterClass.Warrior);
        var enemy = new Enemy { Name = "Dragón Ancestral", MaxHp = 120, CurrentHp = 120, Attack = 18, Behavior = EnemyBehavior.Boss };
        var combat = RenderComponent<CombatPanel>(p => p
            .Add(c => c.Mode, CombatPanel.CombatMode.Fighting)
            .Add(c => c.Player, player)
            .Add(c => c.Enemy, enemy));

        Assert.Contains("<svg", combat.Markup);
        Assert.Contains("behavior-badge", combat.Markup);
        Assert.Contains("JEFE FINAL", combat.Markup);
        Assert.DoesNotContain("⚠", combat.Markup);
        Assert.DoesNotContain("⭐", combat.Markup);
        Assert.DoesNotContain("☠", combat.Markup);
        Assert.DoesNotContain("⚔", combat.Markup);
    }

    [Fact]
    public void CharacterCreation_ShowsThreeClassesWithAnimatedPreviewsAndSkills()
    {
        var cut = RenderComponent<CharacterCreation>(p => p.Add(c => c.HeroName, "Hero"));

        Assert.Contains("Crea tu personaje", cut.Markup);
        Assert.Contains("Guerrero", cut.Markup);
        Assert.Contains("Mago", cut.Markup);
        Assert.Contains("Pícaro", cut.Markup);
        Assert.Contains("Tanque y resistencia", cut.Markup);
        Assert.Contains("Embestida", cut.Markup);
        Assert.Contains("Misil arcano", cut.Markup);
        Assert.Contains("Puñalada trapera", cut.Markup);
        Assert.Contains("Elige tu clase con [1], [2] o [3]", cut.Markup);

        var previews = cut.FindAll("canvas.class-preview");
        Assert.Equal(3, previews.Count);
        Assert.Equal("0", previews[0].GetAttribute("data-class-preview"));
        Assert.Equal("2", previews[2].GetAttribute("data-class-preview"));

        Assert.Contains("<svg", cut.Markup);
        Assert.DoesNotContain("🎯", cut.Markup);
        Assert.DoesNotContain("⚔", cut.Markup);
        // La semilla está oculta por defecto tras un interruptor opcional.
        Assert.DoesNotContain("seed-input", cut.Markup);
        Assert.Contains("Jugar una aventura concreta (opcional)", cut.Markup);
    }

    [Fact]
    public void CharacterCreation_SelectingClass_InvokesCallback()
    {
        var selected = new List<CharacterClass>();
        var cut = RenderComponent<CharacterCreation>(p => p.Add(c => c.OnSelectClass, cls => selected.Add(cls)));

        cut.FindAll("button.class-card")[1].Click();
        cut.FindAll("button.class-card")[2].Click();

        Assert.Equal(new[] { CharacterClass.Mage, CharacterClass.Rogue }, selected);
    }

    [Fact]
    public void CharacterCreation_SeedIsOptional_AndOnlyDigitsAreAccepted()
    {
        string? seed = null;
        var cut = RenderComponent<CharacterCreation>(p => p
            .Add(c => c.HeroName, "Hero")
            .Add(c => c.SeedTextChanged, value => seed = value));

        Assert.DoesNotContain("seed-input", cut.Markup);

        cut.Find("input[type=checkbox]").Change(true);
        var seedInput = cut.Find("input.seed-input");
        seedInput.TriggerEvent("oninput", new ChangeEventArgs { Value = "12ab34" });
        Assert.Equal("1234", seed);

        seed = null;
        cut.Find("button.seed-random-btn").Click();
        Assert.NotNull(seed);
        Assert.InRange(seed!.Length, 1, 6);
        Assert.True(seed.All(char.IsDigit));
    }

    [Fact]
    public void CharacterCreation_DailyChallenge_ShowsTodaysSeed_WithoutSeedInput()
    {
        var cut = RenderComponent<CharacterCreation>(p => p
            .Add(c => c.IsDailyChallenge, true)
            .Add(c => c.DailySeed, 20261231));

        Assert.Contains("Reto diario", cut.Markup);
        Assert.Contains("20261231", cut.Markup);
        Assert.DoesNotContain("Jugar una aventura concreta", cut.Markup);
        Assert.DoesNotContain("seed-input", cut.Markup);
    }

    [Fact]
    public void CharacterCreation_WithSavedGame_WarnsAndOffersAWayBack()
    {
        bool back = false;
        var cut = RenderComponent<CharacterCreation>(p => p
            .Add(c => c.HasSavedGame, true)
            .Add(c => c.OnBack, () => { back = true; }));

        Assert.Contains("Ya hay una partida guardada", cut.Markup);
        cut.Find("button.back-btn").Click();
        Assert.True(back);

        Assert.DoesNotContain("Ya hay una partida guardada", RenderComponent<CharacterCreation>().Markup);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void NewGame_OverAnExistingSave_OnlyReplacesItIfThePlayerConfirms(bool confirms)
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<bool>("TextRPG.Renderer.hasSave").SetResult(true);
        JSInterop.Setup<bool>("confirm", _ => true).SetResult(confirms);
        var cut = RenderComponent<Game>();

        cut.Find("button.start-btn").Click();
        cut.FindAll("button.class-card")[0].Click();

        JSInterop.VerifyInvoke("confirm");
        Assert.Equal(confirms ? 1 : 0, JSInterop.Invocations["TextRPG.Renderer.saveGame"].Count);
        Assert.Equal(!confirms, cut.Markup.Contains("Crea tu personaje"));
    }

    [Fact]
    public void FailedSave_IsShownToThePlayer()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<bool>("TextRPG.Renderer.saveGame", _ => true).SetResult(false);
        var cut = RenderComponent<Game>();

        cut.Find("button.start-btn").Click();
        cut.FindAll("button.class-card")[0].Click();

        var drawn = JSInterop.Invocations["TextRPG.Renderer.pushState"].Last().Arguments[0];
        Assert.Contains("No se pudo guardar la partida", System.Text.Json.JsonSerializer.Serialize(drawn));
    }

    [Fact]
    public void Continue_InTheMiddleOfADungeonFight_ResumesIt_InsteadOfClearingTheFloor()
    {
        var saved = GameActions.CreatePlayer("Hero", CharacterClass.Warrior);
        saved.CurrentLocationId = "dungeon";
        GameActions.EnterDungeon(saved);
        GameActions.CreateDungeonEnemy(saved);
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<bool>("TextRPG.Renderer.hasSave").SetResult(true);
        JSInterop.Setup<string>("TextRPG.Renderer.loadGame").SetResult(System.Text.Json.JsonSerializer.Serialize(saved));
        var cut = RenderComponent<Game>();

        cut.FindAll("button").First(b => b.TextContent.Contains("Continuar partida")).Click();

        Assert.Contains("Atacar", cut.Markup);
        Assert.DoesNotContain("SUPERADO", cut.Markup);
    }
}
