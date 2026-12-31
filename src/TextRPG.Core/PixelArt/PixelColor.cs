namespace TextRPG.Core.PixelArt;

/// 
/// Color RGBA para pixel art. Independiente de librerías de renderizado.
/// 
public readonly struct PixelColor : IEquatable<PixelColor>
{
    public byte R { get; }
    public byte G { get; }
    public byte B { get; }
    public byte A { get; }

    public PixelColor(byte r, byte g, byte b, byte a = 255)
    {
        R = r; G = g; B = b; A = a;
    }

    public bool IsTransparent => A == 0;
    public static PixelColor Transparent => new(0, 0, 0, 0);
    public static PixelColor Black => new(0, 0, 0);
    public static PixelColor White => new(255, 255, 255);

    /// <summary>Mezcla lineal entre dos colores (t=0 devuelve este color, t=1 el otro).</summary>
    public PixelColor Mix(PixelColor other, float t)
    {
        t = Math.Clamp(t, 0f, 1f);
        return new PixelColor(
            (byte)Math.Round(R + (other.R - R) * t),
            (byte)Math.Round(G + (other.G - G) * t),
            (byte)Math.Round(B + (other.B - B) * t),
            (byte)Math.Round(A + (other.A - A) * t));
    }

    /// <summary>Aclara el color acercándolo al blanco.</summary>
    public PixelColor Lighten(float amount) => Mix(White, amount);

    /// <summary>Oscurece el color acercándolo al negro.</summary>
    public PixelColor Darken(float amount) => Mix(Black, amount);

    /// <summary>Devuelve una copia con la transparencia indicada.</summary>
    public PixelColor WithAlpha(byte a) => new(R, G, B, a);

    public override bool Equals(object? obj) =>
        obj is PixelColor other && Equals(other);

    public bool Equals(PixelColor other) =>
        R == other.R && G == other.G && B == other.B && A == other.A;

    public override int GetHashCode() =>
        HashCode.Combine(R, G, B, A);

    public static bool operator ==(PixelColor a, PixelColor b) => a.Equals(b);
    public static bool operator !=(PixelColor a, PixelColor b) => !a.Equals(b);
}
