namespace TextRPG.Tests;

/// <summary>Azar fijo: sin críticos ni esquivas, y sin variación en el daño.</summary>
internal sealed class FixedRandom : Random
{
    public override int Next(int maxValue) => maxValue - 1;
    public override int Next(int minValue, int maxValue) => 0;
}
