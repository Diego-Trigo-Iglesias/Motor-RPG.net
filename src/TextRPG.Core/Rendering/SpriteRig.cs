using TextRPG.Core.PixelArt;

namespace TextRPG.Core.Rendering;

/// <summary>Giro (radianes) y desplazamiento (texels) de una pieza respecto a su reposo.</summary>
public struct Limb
{
    public float Rot, Dx, Dy;
}

/// <summary>Pieza de un sprite: sus rectángulos [x, y, ancho, alto] en texels, su articulación y, si cuelga de otra, su pieza madre.</summary>
public sealed record RigPart(string Name, int PivotX, int PivotY, int[][] Rects, string? Parent = null, bool Back = false);

/// <summary>Tapa el hueco que deja un recorte con el color del texel (ColorX, ColorY); Part = pieza que lo recibe, o el cuerpo.</summary>
public sealed record RigPatch(int X, int Y, int W, int H, int ColorX, int ColorY, string? Part = null);

/// <summary>
/// Esqueleto de un sprite para el escritorio: cabeza, brazos, arma, piernas, alas o cola como piezas que giran
/// desde su articulación. Los mismos datos que RIGS en canvasRenderer.js: si cambia uno, cambia el otro.
/// Parts va en orden de recorte (la primera se queda los texels que comparta con otra) y se pinta al revés.
/// </summary>
public sealed class SpriteRig
{
    public int Size { get; private init; }
    /// <summary>Fila de la cadera; 0 si el sprite no tiene piernas que flexionar.</summary>
    public int Hip { get; private init; }
    public RigPart[] Parts { get; private init; } = [];
    public RigPatch[] Patches { get; private init; } = [];
    /// <summary>Vida en reposo de cada pieza; los ataques se suman encima.</summary>
    public Func<float, Dictionary<string, Limb>> Idle { get; private init; } = _ => new();

    public RigPart? Part(string name) => Array.Find(Parts, p => p.Name == name);

    /// <summary>Suma un giro y un desplazamiento a una pieza de la pose.</summary>
    public static void Add(Dictionary<string, Limb> pose, string name, float rot, float dx = 0, float dy = 0)
    {
        pose.TryGetValue(name, out var q);
        q.Rot += rot; q.Dx += dx; q.Dy += dy;
        pose[name] = q;
    }

    /// <summary>Brazo y arma con ángulos absolutos (0 = como en el sprite): el arma cuelga de la mano y gira lo que le falte.</summary>
    public static void Wield(Dictionary<string, Limb> pose, string arm, string weapon, float armRot, float bladeRot)
    {
        Add(pose, arm, armRot);
        Add(pose, weapon, bladeRot - armRot);
    }

    /// <summary>Trocea el sprite: el cuerpo sin las piezas y cada pieza en su propia capa, con los parches puestos.</summary>
    public (PixelSprite Body, Dictionary<string, PixelSprite> Parts) Cut(PixelSprite sprite)
    {
        var body = PixelSprite.Create(sprite.Width, sprite.Height);
        sprite.DrawOn(body);
        var layers = new Dictionary<string, PixelSprite>();
        foreach (var part in Parts)
        {
            var layer = layers[part.Name] = PixelSprite.Create(sprite.Width, sprite.Height);
            foreach (var r in part.Rects)
                for (int y = r[1]; y < r[1] + r[3]; y++)
                    for (int x = r[0]; x < r[0] + r[2]; x++)
                    {
                        if (body.IsTransparent(x, y)) continue;
                        layer.SetPixel(x, y, body.GetPixel(x, y));
                        body.SetPixel(x, y, PixelColor.Transparent);
                    }
        }
        foreach (var q in Patches)
        {
            var target = q.Part == null ? body : layers[q.Part];
            var color = sprite.GetPixel(q.ColorX, q.ColorY);
            for (int y = q.Y; y < q.Y + q.H; y++)
                for (int x = q.X; x < q.X + q.W; x++)
                    if (!sprite.IsTransparent(x, y) && target.IsTransparent(x, y))
                        target.SetPixel(x, y, color);
        }
        return (body, layers);
    }

    public static SpriteRig? For(string key) => All.GetValueOrDefault(key);

    private static float Sin(float v) => MathF.Sin(v);
    private static Limb R(float rot) => new() { Rot = rot };
    private static Limb Y(float dy) => new() { Dy = dy };

    public static readonly IReadOnlyDictionary<string, SpriteRig> All = new Dictionary<string, SpriteRig>
    {
        ["warrior"] = new()
        {
            Size = 64, Hip = 47,
            Parts =
            [
                new("weapon", 59, 43, [[56, 0, 7, 9], [57, 9, 5, 27], [58, 36, 6, 1], [52, 37, 12, 3], [58, 40, 6, 7], [57, 47, 6, 3], [56, 50, 6, 1]], "armR"),
                new("shield", 9, 43, [[5, 31, 9, 3], [2, 34, 14, 4], [0, 38, 17, 11], [2, 49, 14, 4], [4, 53, 10, 3]]),
                new("armR", 51, 32, [[47, 33, 11, 12], [50, 45, 8, 6]]),
                new("head", 32, 20, [[17, 0, 31, 19], [20, 19, 24, 2]]),
                new("legL", 23, 47, [[18, 47, 10, 8], [16, 55, 12, 4], [13, 59, 15, 4]]),
                new("legR", 41, 47, [[36, 47, 10, 8], [36, 55, 12, 4], [36, 59, 15, 4]]),
            ],
            Patches = [new(47, 33, 7, 18, 49, 53), new(8, 31, 9, 14, 54, 36), new(8, 45, 9, 11, 49, 53), new(20, 17, 24, 4, 30, 22), new(16, 47, 12, 14, 31, 52), new(36, 47, 12, 14, 31, 52)],
            Idle = tm =>
            {
                float a = Sin(tm * 1.7f) * 0.07f;
                return new() { ["armR"] = R(a), ["weapon"] = R(Sin(tm * 1.1f) * 0.05f - a), ["shield"] = Y(Sin(tm * 1.7f + 1) > 0.5f ? -1 : 0) };
            },
        },
        ["mage"] = new()
        {
            Size = 64,
            Parts =
            [
                new("weapon", 54, 44, [[49, 4, 13, 15], [52, 17, 5, 8], [53, 25, 4, 37], [52, 53, 1, 3]], "armR"),
                new("armR", 46, 27, [[42, 25, 11, 15], [44, 40, 9, 9]]),
                new("armL", 17, 27, [[8, 25, 14, 18], [10, 43, 9, 7]]),
                new("head", 32, 21, [[14, 0, 35, 20], [24, 20, 16, 6], [26, 26, 13, 6], [29, 32, 8, 5]]),
            ],
            Patches = [new(42, 25, 11, 24, 40, 45), new(8, 25, 14, 25, 24, 45), new(24, 20, 16, 17, 40, 45)],
            Idle = tm =>
            {
                float a = Sin(tm * 1.3f) * 0.07f;
                return new() { ["armR"] = R(a), ["weapon"] = R(Sin(tm * 0.9f) * 0.06f - a), ["armL"] = R(Sin(tm * 1.3f + 2) * 0.08f), ["head"] = R(Sin(tm * 0.8f) * 0.05f) };
            },
        },
        ["rogue"] = new()
        {
            Size = 64, Hip = 50,
            Parts =
            [
                new("weapon", 54, 45, [[51, 46, 8, 2], [52, 48, 6, 13]], "armR"),
                new("offhand", 9, 45, [[5, 46, 8, 2], [6, 48, 6, 13]], "armL"),
                new("armR", 50, 29, [[45, 27, 11, 14], [48, 41, 9, 5]]),
                new("armL", 13, 29, [[8, 27, 11, 14], [7, 41, 9, 5]]),
                new("head", 32, 23, [[17, 0, 31, 21], [22, 21, 24, 3]]),
                new("legL", 22, 50, [[18, 50, 10, 5], [16, 55, 12, 4], [12, 59, 17, 4]]),
                new("legR", 41, 50, [[36, 50, 10, 5], [36, 55, 12, 4], [35, 59, 17, 4]]),
            ],
            Patches = [new(22, 21, 24, 3, 30, 24), new(16, 50, 12, 10, 31, 52), new(36, 50, 12, 10, 31, 52)],
            Idle = tm =>
            {
                float a = Sin(tm * 2.2f) * 0.09f, twirl = Sin(tm * 2.2f + 1) * 0.16f;
                return new() { ["armR"] = R(-a), ["armL"] = R(a), ["weapon"] = R(twirl + a), ["offhand"] = R(-twirl - a) };
            },
        },
        ["rat"] = new()
        {
            Size = 32,
            Parts =
            [
                new("tail", 27, 19, [[27, 12, 5, 8], [26, 16, 1, 3]]),
                new("head", 13, 16, [[5, 2, 14, 9], [0, 11, 14, 10], [2, 21, 3, 1]]),
                new("legL", 9, 27, [[5, 27, 8, 4]]),
                new("legR", 19, 27, [[15, 27, 8, 4]]),
            ],
            Patches = [new(0, 11, 14, 10, 18, 24)],
            Idle = tm =>
            {
                float s = Sin(tm * 6.4f);
                return new() { ["tail"] = R(Sin(tm * 3.1f) * 0.4f), ["head"] = new() { Rot = Sin(tm * 3.2f) * 0.08f, Dy = s > 0.7f ? 1 : 0 }, ["legL"] = Y(s > 0.5f ? -1 : 0), ["legR"] = Y(s < -0.5f ? -1 : 0) };
            },
        },
        ["goblin"] = new()
        {
            Size = 32,
            Parts =
            [
                new("weapon", 28, 21, [[27, 4, 3, 13], [26, 13, 1, 4], [25, 17, 7, 2], [26, 19, 4, 6]]),
                new("armL", 8, 18, [[4, 17, 6, 13]]),
                new("head", 16, 16, [[0, 2, 27, 15], [29, 4, 3, 4]]),
                new("legL", 13, 28, [[9, 28, 7, 4]]),
                new("legR", 19, 28, [[16, 28, 7, 4]]),
            ],
            Patches = [new(27, 5, 2, 4, 31, 6, "head")],   // el trozo de oreja que tapaba la daga
            Idle = tm =>
            {
                float s = Sin(tm * 3.3f);
                return new() { ["weapon"] = R(Sin(tm * 3.3f + 0.6f) * 0.16f), ["armL"] = R(0.2f + Sin(tm * 3.3f + 1.2f) * 0.3f), ["head"] = R(Sin(tm * 1.65f) * 0.08f), ["legL"] = Y(s > 0.5f ? -1 : 0), ["legR"] = Y(s < -0.5f ? -1 : 0) };
            },
        },
        ["skeleton"] = new()
        {
            Size = 32,
            Parts =
            [
                new("weapon", 27, 23, [[25, 6, 5, 10], [26, 16, 3, 4], [26, 20, 5, 2], [26, 22, 4, 3]], "armR"),
                new("jaw", 16, 13, [[9, 13, 15, 3]], "head"),
                new("armR", 23, 18, [[21, 16, 5, 6], [22, 22, 4, 3], [22, 25, 6, 3]]),
                new("armL", 8, 18, [[5, 16, 6, 6], [5, 22, 5, 7]]),
                new("head", 16, 15, [[7, 0, 18, 16]]),
                new("legL", 14, 28, [[11, 28, 5, 4]]),
                new("legR", 18, 28, [[16, 28, 6, 4]]),
            ],
            Patches = [new(9, 13, 15, 3, 12, 8, "head")],
            Idle = tm =>
            {
                float a = Sin(tm * 2.1f + 2) * 0.1f;
                return new()
                {
                    ["head"] = R(Sin(tm * 4.2f) * 0.08f), ["jaw"] = Y(Sin(tm * 1.3f) > 0.5f && Sin(tm * 19) > 0 ? 1 : 0),
                    ["armL"] = R(Sin(tm * 2.1f) * 0.24f), ["armR"] = R(a), ["weapon"] = R(Sin(tm * 1.4f) * 0.09f - a),
                };
            },
        },
        ["orc"] = new()
        {
            Size = 32,
            Parts =
            [
                new("weapon", 28, 25, [[22, 4, 7, 2], [24, 6, 8, 7], [28, 13, 1, 14]], "armR"),
                new("armR", 26, 22, [[24, 23, 6, 9]]),
                new("armL", 5, 22, [[1, 23, 7, 9]]),
                new("head", 16, 17, [[7, 2, 17, 13], [10, 15, 13, 3], [11, 18, 2, 1], [20, 18, 2, 1]]),
                new("legL", 12, 27, [[8, 27, 8, 5]]),
                new("legR", 19, 27, [[16, 27, 8, 5]]),
            ],
            // El mango del hacha va detrás del brazo y solo asoma un texel: se engorda y se tapa su hueco
            Patches = [new(27, 13, 1, 14, 28, 14, "weapon"), new(28, 23, 1, 4, 26, 24, "armR"), new(28, 13, 1, 10, 26, 18), new(10, 15, 13, 4, 12, 20)],
            Idle = tm =>
            {
                float b = Sin(tm * 1.9f);
                return new() { ["head"] = Y(b > 0.4f ? 1 : 0), ["armL"] = R(b * 0.12f), ["armR"] = R(-b * 0.08f), ["weapon"] = R(b * 0.08f + Sin(tm * 0.9f) * 0.07f) };
            },
        },
        ["dragon"] = new()
        {
            Size = 32,
            Parts =
            [
                new("tail", 24, 28, [[30, 16, 2, 5], [26, 21, 6, 4], [26, 25, 5, 2], [24, 27, 6, 1], [22, 28, 7, 3]]),
                new("head", 16, 15, [[7, 0, 19, 11], [9, 11, 15, 1], [10, 12, 13, 1], [11, 13, 11, 1], [12, 14, 9, 1], [13, 15, 7, 1]]),
                new("wingL", 12, 15, [[0, 3, 13, 13], [1, 16, 10, 7]], Back: true),
                new("wingR", 20, 15, [[20, 3, 12, 13], [22, 16, 9, 1], [26, 17, 5, 4]], Back: true),
            ],
            Idle = tm =>
            {
                float f = Sin(tm * 4.2f + Sin(tm * 4.2f) * 0.6f);   // baja el ala más deprisa de lo que la sube
                return new() { ["wingL"] = R(f * 0.32f), ["wingR"] = R(-f * 0.32f), ["tail"] = R(Sin(tm * 2.1f + 1) * 0.22f), ["head"] = new() { Rot = Sin(tm * 1.05f) * 0.06f, Dy = Sin(tm * 4.2f + 2) > 0.4f ? 1 : 0 } };
            },
        },
    };
}
