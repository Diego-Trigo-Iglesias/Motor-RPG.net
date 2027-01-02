using TextRPG.Core;
using TextRPG.Core.Constants;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using Xunit;

namespace TextRPG.Tests;

/// <summary>Tests de internacionalización es/en (punto 10 de la hoja de ruta).</summary>
public sealed class LocalizationTests
{
    private static void WithLanguage(string language, Action action)
    {
        var previous = Loc.Language;
        try
        {
            Loc.SetLanguage(language);
            action();
        }
        finally
        {
            Loc.SetLanguage(previous);
        }
    }

    [Fact]
    public void Spanish_IsTheDefault_AndReturnsOriginalTexts()
    {
        WithLanguage(Loc.Spanish, () =>
        {
            Assert.Equal("es", Loc.Language);
            Assert.False(Loc.IsEnglish);
            Assert.Equal("Poción pequeña", Loc.T("Poción pequeña"));
            Assert.Equal("Restaura 30 HP", ItemCatalog.PotionSmall.Description);
            Assert.Equal("Primera sangre", QuestCatalog.FirstBlood.Name);
            Assert.Equal("Aldea de Piedragrís", World.Get("village").Name);
            Assert.Equal("Golpe seguro que aturde al enemigo un turno", Player.Create("Hero", CharacterClass.Warrior).SkillDescription);
            Assert.Equal("Héroe", GameActions.CreatePlayer("", CharacterClass.Warrior).Player.Name);
            Assert.Equal("Ataque normal", new Enemy { Behavior = EnemyBehavior.Normal }.IntentText);
        });
    }

    [Theory]
    [InlineData("es", "es")]
    [InlineData("es-ES", "es")]
    [InlineData("en", "en")]
    [InlineData("en-US", "en")]
    [InlineData("EN-gb", "en")]
    [InlineData("fr", "es")]
    [InlineData("", "es")]
    [InlineData(null, "es")]
    public void Normalize_MapsEnglishVariantsToEn_AndEverythingElseToSpanish(string? input, string expected)
    {
        Assert.Equal(expected, Loc.Normalize(input));
    }

    [Fact]
    public void SetLanguage_RaisesLanguageChanged_OnlyWhenItActuallyChanges()
    {
        var previous = Loc.Language;
        int events = 0;
        void Handler() => events++;
        Loc.LanguageChanged += Handler;
        try
        {
            Loc.SetLanguage(Loc.English);
            Loc.SetLanguage("en-US");
            Loc.SetLanguage(Loc.Spanish);
            Assert.Equal(2, events);
        }
        finally
        {
            Loc.LanguageChanged -= Handler;
            Loc.SetLanguage(previous);
        }
    }

    [Fact]
    public void English_TranslatesItemsQuestsLocationsAndSkills()
    {
        WithLanguage(Loc.English, () =>
        {
            Assert.True(Loc.IsEnglish);
            Assert.Equal("Small Potion", ItemCatalog.PotionSmall.Name);
            Assert.Equal("Restores 30 HP", ItemCatalog.PotionSmall.Description);
            Assert.Equal("Antidote", ItemCatalog.Antidote.Name);
            Assert.Equal("Iron Sword", ItemCatalog.IronSword.Name);
            Assert.Equal("+6ATK", ItemCatalog.IronSword.ToStatString());
            Assert.Equal("First Blood", QuestCatalog.FirstBlood.Name);
            Assert.Equal("Win your first battle for Valdumbra.", QuestCatalog.FirstBlood.Description);
            Assert.Equal("LEGENDS OF VALDUMBRA", Loc.T("LEYENDAS DE VALDUMBRA"));
            Assert.Equal("Forge your legend before night falls.", Loc.T("Forja tu leyenda antes de que caiga la noche."));
            Assert.Equal("Dungeon Crawler", QuestCatalog.DungeonCrawler.Name);
            Assert.Equal("Greystone Village", World.Get("village").Name);
            Assert.Equal("Deep Dungeon", World.Get("dungeon").Name);
            Assert.Equal("Charge", Player.Create("Hero", CharacterClass.Warrior).SkillName);
            Assert.Equal("Arcane Missile", Player.Create("Hero", CharacterClass.Mage).SkillName);
            Assert.StartsWith("Ignores shield and defence", Player.Create("Hero", CharacterClass.Mage).SkillDescription);
            Assert.Equal("Backstab", Player.Create("Hero", CharacterClass.Rogue).SkillName);
        });
    }

    [Fact]
    public void English_TranslatesEnemiesIntentsAndGameActions()
    {
        WithLanguage(Loc.English, () =>
        {
            Assert.Equal("Goblin", Enemy.Templates[1].Name);
            Assert.Equal("Shadow Rat", Enemy.CreateDungeonEnemy(1, 1).Name);
            Assert.Equal("Ancient Dragon", Enemy.CreateDungeonEnemy(5, 1).Name);
            Assert.Equal("Normal attack", new Enemy { Behavior = EnemyBehavior.Normal }.IntentText);
            Assert.Equal("Shield active (2 hits)", new Enemy { Behavior = EnemyBehavior.Shielded, ShieldTurns = 2 }.IntentText);
            Assert.Equal("Dragon breath! Massive attack (×3)", new Enemy { Behavior = EnemyBehavior.Boss, BossChargeCounter = 0 }.IntentText);

            var state = GameActions.CreatePlayer("", CharacterClass.Warrior);
            Assert.Equal("Hero", state.Player.Name);
            var (used, message, _) = GameActions.UsePotion(state.Player);
            Assert.False(used);
            Assert.Equal("You have no potions in your inventory.", message);
            state.Player.Gold = 0;
            int swordIndex = Array.FindIndex(ShopCatalog.Items, item => item.Id == "sword_iron");
            var bought = GameActions.BuyItem(state.Player, swordIndex);
            Assert.False(bought.Success);
            Assert.Equal("You don't have enough gold.", bought.Message);
        });
    }

    [Fact]
    public void SwitchingBackToSpanish_RestoresSpanishCatalogues()
    {
        WithLanguage(Loc.English, () =>
        {
            Assert.Equal("Small Potion", ItemCatalog.PotionSmall.Name);
            Loc.SetLanguage(Loc.Spanish);
            Assert.Equal("Poción pequeña", ItemCatalog.PotionSmall.Name);
            Assert.Equal("Primera sangre", QuestCatalog.FirstBlood.Name);
        });
    }
}
