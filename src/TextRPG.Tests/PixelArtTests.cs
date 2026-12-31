using TextRPG.Core.Enums;
using TextRPG.Core.PixelArt;
using Xunit;

namespace TextRPG.Tests;

/// <summary>Tests del pixel art de 1.4.0: resolución, detalle, contorno y paletas.</summary>
public sealed class PixelArtTests
{
    private static int AlphaCount(PixelSprite s)
    {
        int n = 0;
        for (int y = 0; y < s.Height; y++)
            for (int x = 0; x < s.Width; x++)
                if (!s.IsTransparent(x, y)) n++;
        return n;
    }

    private static int DistinctColors(PixelSprite s)
    {
        var set = new HashSet<(byte, byte, byte)>();
        for (int y = 0; y < s.Height; y++)
            for (int x = 0; x < s.Width; x++)
            {
                var p = s.GetPixel(x, y);
                if (!p.IsTransparent) set.Add((p.R, p.G, p.B));
            }
        return set.Count;
    }

    private static string Signature(PixelSprite s)
    {
        var sb = new System.Text.StringBuilder(s.Width * s.Height);
        for (int i = 0; i < s.TotalPixels; i++)
        {
            var p = s.GetPixels()[i];
            sb.Append(p.A).Append(p.R).Append(p.G).Append(p.B).Append(';');
        }
        return sb.ToString();
    }

    [Theory]
    [InlineData(CharacterClass.Warrior)]
    [InlineData(CharacterClass.Mage)]
    [InlineData(CharacterClass.Rogue)]
    public void PlayerSprites_Are64x64_WithRichDetailAndOutline(CharacterClass cls)
    {
        var s = PlayerSprites.ForClass(cls);
        Assert.Equal(64, s.Width);
        Assert.Equal(64, s.Height);
        Assert.True(AlphaCount(s) > 1800, $"Pocos píxeles opacos en {cls}");
        Assert.True(DistinctColors(s) >= 25, $"Pocos colores en {cls}: {DistinctColors(s)}");
        // Esquinas libres y contorno: algún píxel opaco toca un vecino transparente
        Assert.True(s.IsTransparent(0, 0) && s.IsTransparent(63, 0) && s.IsTransparent(0, 63));
        bool hasContour = false;
        for (int y = 0; y < s.Height && !hasContour; y++)
            for (int x = 0; x < s.Width && !hasContour; x++)
                if (!s.IsTransparent(x, y) && (s.IsTransparent(x - 1, y) || s.IsTransparent(x + 1, y) || s.IsTransparent(x, y - 1) || s.IsTransparent(x, y + 1)))
                    hasContour = true;
        Assert.True(hasContour);
    }

    [Fact]
    public void PlayerSprites_ForClass_ReturnsMatchingSpriteAndDistinctDesigns()
    {
        Assert.Same(PlayerSprites.Warrior, PlayerSprites.ForClass(CharacterClass.Warrior));
        Assert.Same(PlayerSprites.Mage, PlayerSprites.ForClass(CharacterClass.Mage));
        Assert.Same(PlayerSprites.Rogue, PlayerSprites.ForClass(CharacterClass.Rogue));
        var sigs = new[]
        {
            Signature(PlayerSprites.Warrior),
            Signature(PlayerSprites.Mage),
            Signature(PlayerSprites.Rogue)
        };
        Assert.Equal(3, sigs.Distinct().Count());
    }

    [Theory]
    [InlineData("Rata", "Rat")]
    [InlineData("Goblin", "Goblin")]
    [InlineData("Esqueleto", "Skeleton")]
    [InlineData("Orco", "Orc")]
    [InlineData("Dragón", "Dragon")]
    public void EnemySprites_Are32x32_AndMatchByNameInSpanishAndEnglish(string es, string en)
    {
        var a = EnemySprites.ForName(es);
        var b = EnemySprites.ForName(en);
        Assert.Same(a, b);
        Assert.Equal(32, a.Width);
        Assert.Equal(32, a.Height);
        Assert.True(AlphaCount(a) > 420, $"Pocos píxeles opacos en {es}");
        Assert.True(DistinctColors(a) >= 10, $"Pocos colores en {es}: {DistinctColors(a)}");
    }

    [Fact]
    public void EnemySprites_AllHaveDifferentDesigns()
    {
        var names = new[] { "Rata", "Goblin", "Esqueleto", "Orco", "Dragón" };
        var sigs = names.Select(EnemySprites.ForName).Select(Signature).Distinct().Count();
        Assert.Equal(5, sigs);
    }

    [Fact]
    public void EffectSprites_AreDetailedAndMulticolor()
    {
        var effects = new[]
        {
            EffectSprites.Slash, EffectSprites.CriticalHit, EffectSprites.Heal,
            EffectSprites.Fire, EffectSprites.Dodge, EffectSprites.Victory
        };
        foreach (var e in effects)
        {
            Assert.True(e.Width >= 20 && e.Height >= 10);
            Assert.True(DistinctColors(e) >= 3, "Los efectos deben tener degradado de color");
        }
        Assert.True(effects.Select(Signature).Distinct().Count() == effects.Length);
    }

    [Fact]
    public void PixelColor_MixLightenDarkenAndAlpha()
    {
        var a = new PixelColor(100, 80, 60);
        var b = new PixelColor(200, 160, 120);
        var mid = a.Mix(b, 0.5f);
        Assert.Equal((byte)150, mid.R);
        Assert.Equal((byte)120, mid.G);
        Assert.Equal((byte)90, mid.B);
        Assert.True(a.Lighten(0.25f).R > a.R);
        Assert.True(a.Darken(0.25f).R < a.R);
        Assert.Equal((byte)128, a.WithAlpha(128).A);
    }

    [Fact]
    public void PixelSprite_LargerCanvas_KeepsDrawingWithinBounds()
    {
        var s = PixelSprite.Create(64, 64);
        s.SetPixel(63, 63, new PixelColor(255, 0, 0));
        s.SetPixel(64, 64, new PixelColor(0, 255, 0)); // fuera de rango: se ignora
        Assert.Equal((byte)255, s.GetPixel(63, 63).R);
        Assert.True(s.IsTransparent(64, 64));
    }
}