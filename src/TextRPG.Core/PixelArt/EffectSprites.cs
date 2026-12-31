namespace TextRPG.Core.PixelArt;

/// Efectos de combate en pixel art con degradados y contorno brillante.
public static class EffectSprites
{
    /// Corte 24×11.
    public static PixelSprite Slash => _slash.Value;
    private static readonly Lazy<PixelSprite> _slash = new(() => PixelSprite.FromAscii([
        "       oooooooo       ",
        "     oossssssssoo     ",
        "   oossswwwwwwssoo    ",
        "  ossswwwwwwwwwssoo   ",
        " osswwwwwwwwwssssso   ",
        "osswwwwwwsssssssso    ",
        "osswwwwwsssssssoo     ",
        " osswwsssssssoo       ",
        "  ossssssooo          ",
        "   osssoo             ",
        "     oooo             ",
    ], new() { ['o'] = new(90, 170, 255), ['s'] = new(180, 225, 255), ['w'] = new(255, 255, 255) }));

    /// Explosión crítica 24×18.
    public static PixelSprite CriticalHit => _crit.Value;
    private static readonly Lazy<PixelSprite> _crit = new(() => PixelSprite.FromAscii([
        "           ooo          ",
        "    o      ooo      o   ",
        "     oo   ooyoo   oo    ",
        "      oooyyyyyyooo      ",
        "   oo  yywwwwwwyy  oo   ",
        "     oyywwwwwwwwyyo     ",
        "  oooyywwwwwwwwwwyyooo  ",
        "  oyywwwwwwwwwwwwwwyyyo ",
        "  oyywwwwwwwwwwwwwwyyyo ",
        "  oooyywwwwwwwwwwyyooo  ",
        "     oyywwwwwwwwyyo     ",
        "   oo  yywwwwwwyy  oo   ",
        "      oooyyyyyyooo      ",
        "     oo   ooyoo   oo    ",
        "    o      ooo      o   ",
        "           ooo          ",
    ], new() { ['o'] = new(255, 140, 30), ['y'] = new(255, 220, 60), ['w'] = new(255, 255, 240) }));

    /// Curación 24×15.
    public static PixelSprite Heal => _heal.Value;
    private static readonly Lazy<PixelSprite> _heal = new(() => PixelSprite.FromAscii([
        "       g  l  g         ",
        "         lll           ",
        "        glllg          ",
        "       glllllg         ",
        "  g    glllllg    g    ",
        "       glllllg         ",
        "ggggggggllwllgggggggggg",
        "  llllllllwwwlllllll   ",
        "ggggggggllwllggggggggg ",
        "       glllllg         ",
        "  g    glllllg    g    ",
        "       glllllg         ",
        "        glllg          ",
        "         lll           ",
        "       g  l  g         ",
    ], new() { ['g'] = new(70, 210, 80), ['l'] = new(160, 255, 170), ['w'] = new(255, 255, 255) }));

    /// Fuego 20×18.
    public static PixelSprite Fire => _fire.Value;
    private static readonly Lazy<PixelSprite> _fire = new(() => PixelSprite.FromAscii([
        "          k          ",
        "         krk         ",
        "        krrrk        ",
        "       krrork        ",
        "      krroook        ",
        "     krrooookr       ",
        "     krrooyokr       ",
        "    krrooyyookr      ",
        "    krrooyyyokr      ",
        "   krrooyyyyookr     ",
        "   krrooywyyookr     ",
        "   krrooywyyookr     ",
        "    krrooyyookr      ",
        "    krrroooookr      ",
        "     krrroookr       ",
        "      krrrrokr       ",
        "       krrrrk        ",
        "        kkkk         ",
    ], new() { ['k'] = new(170, 30, 20), ['r'] = new(255, 60, 20), ['o'] = new(255, 150, 30), ['y'] = new(255, 230, 90), ['w'] = new(255, 255, 220) }));

    /// Esquiva 24×12.
    public static PixelSprite Dodge => _dodge.Value;
    private static readonly Lazy<PixelSprite> _dodge = new(() => PixelSprite.FromAscii([
        "      oooooooo          ",
        "    oocccccccoo         ",
        "  oocccwwwwcccco        ",
        " occcwwwccwwwccco       ",
        " occwwcc  occwwcco      ",
        " occwwcc  occwwcco      ",
        " occccwwwccwwwccco      ",
        "  oocccwwwwcccco        ",
        "    oocccccccoo         ",
        "      oooooooo          ",
    ], new() { ['o'] = new(60, 140, 190), ['c'] = new(120, 225, 245), ['w'] = new(240, 255, 255) }));

    /// Victoria 24×16.
    public static PixelSprite Victory => _victory.Value;
    private static readonly Lazy<PixelSprite> _victory = new(() => PixelSprite.FromAscii([
        "    y    y    y    y    ",
        "   yyy  yyy  yyy  yyy   ",
        "  oyyyyyyyyyyyyyyyyyo   ",
        " oyyywwyyywwyyywwyyyyo  ",
        "  oyyyyyyyyyyyyyyyyyo   ",
        "   yyyyyyyyyyyyyyyy     ",
        "    oyyyyyyyyyyyyyo     ",
        "     oyyyyyyyyyyyo      ",
        "      oyyyyyyyyyo       ",
        "       oyyyyyyyo        ",
        "        oyyyyyo         ",
        "         oyyyo          ",
        "          oyo           ",
        "           o            ",
    ], new() { ['o'] = new(190, 140, 20), ['y'] = new(255, 210, 50), ['w'] = new(255, 250, 210) }));
}