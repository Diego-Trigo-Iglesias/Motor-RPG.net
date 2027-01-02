using TextRPG.Core.PixelArt;
using TextRPG.Core.Rendering;
using Xunit;

namespace TextRPG.Tests;

/// <summary>Tests de los esqueletos de 1.11.0: el troceado por piezas no pierde ni inventa silueta.</summary>
public sealed class SpriteRigTests
{
    public static IEnumerable<object[]> Rigs() => SpriteRig.All.Keys.Select(k => new object[] { k });

    private static PixelSprite SpriteOf(string key) => key switch
    {
        "warrior" => PlayerSprites.Warrior,
        "mage" => PlayerSprites.Mage,
        "rogue" => PlayerSprites.Rogue,
        "rat" => EnemySprites.Rat,
        "goblin" => EnemySprites.Goblin,
        "skeleton" => EnemySprites.Skeleton,
        "orc" => EnemySprites.Orc,
        _ => EnemySprites.Dragon,
    };

    [Theory]
    [MemberData(nameof(Rigs))]
    public void Rig_NombraSoloPiezasQueTiene(string key)
    {
        var rig = SpriteRig.For(key)!;
        Assert.Equal(SpriteOf(key).Width, rig.Size);
        Assert.All(rig.Idle(0).Keys, name => Assert.NotNull(rig.Part(name)));
        Assert.All(rig.Parts, p => Assert.True(p.Parent == null || rig.Part(p.Parent) != null, p.Name));
        Assert.All(rig.Patches, q => Assert.True(q.Part == null || rig.Part(q.Part) != null));
    }

    [Theory]
    [MemberData(nameof(Rigs))]
    public void Cut_EnReposoRecomponeElSprite(string key)
    {
        var sprite = SpriteOf(key);
        var rig = SpriteRig.For(key)!;
        var (body, parts) = rig.Cut(sprite);

        // Mismo orden que el dibujo: piezas de fondo, cuerpo y piezas de delante, con la primera encima
        var composed = PixelSprite.Create(sprite.Width, sprite.Height);
        foreach (var p in rig.Parts.Reverse().Where(p => p.Back)) parts[p.Name].DrawOn(composed);
        body.DrawOn(composed);
        foreach (var p in rig.Parts.Reverse().Where(p => !p.Back)) parts[p.Name].DrawOn(composed);

        int changed = 0;
        for (int y = 0; y < sprite.Height; y++)
            for (int x = 0; x < sprite.Width; x++)
            {
                Assert.Equal(sprite.IsTransparent(x, y), composed.IsTransparent(x, y));
                if (!sprite.GetPixel(x, y).Equals(composed.GetPixel(x, y))) changed++;
            }
        // Solo el orco repinta a propósito: engorda un texel el mango del hacha
        Assert.True(changed <= (key == "orc" ? 14 : 0), $"{key}: {changed} texels cambian de color en reposo");
    }

    [Fact]
    public void Wield_ElArmaGiraLoQueLeFaltaAlBrazo()
    {
        var pose = new Dictionary<string, Limb>();
        SpriteRig.Wield(pose, "armR", "weapon", -1f, 0.5f);
        Assert.Equal(-1f, pose["armR"].Rot);
        Assert.Equal(1.5f, pose["weapon"].Rot);
    }
}
