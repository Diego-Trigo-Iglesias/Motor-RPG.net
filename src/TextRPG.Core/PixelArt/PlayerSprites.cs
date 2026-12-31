namespace TextRPG.Core.PixelArt;

using static SpriteHelpers;

/// Sprites 64×64 con rampas de color, sombreado y contorno.
/// Clase parcial — cada sprite vive en su propio archivo.
public static partial class PlayerSprites
{
    // Colores compartidos
    private static readonly PixelColor
        SkinS = new(252, 222, 188), Skin = new(230, 190, 150),
        SkinD = new(198, 158, 122), SkinDD = new(150, 112, 82),
        EyeW = new(255, 255, 255), EyeP = new(32, 36, 54),
        Outl = new(20, 16, 28);

    // Guerrero — rojo, acero y oro
    private static readonly PixelColor
        HR = new(212, 58, 52), HR_L = new(240, 98, 80), HR_D = new(164, 36, 38), HR_DD = new(104, 20, 26),
        HG = new(232, 196, 72), HG_L = new(255, 234, 146), HG_D = new(158, 122, 30),
        AS = new(198, 210, 232), AS_L = new(234, 242, 252), AM = new(150, 166, 192),
        AM_D = new(110, 126, 154), AD = new(68, 80, 104), AD_D = new(40, 48, 66),
        CP = new(190, 44, 44), CP_L = new(224, 78, 66), CD = new(138, 26, 30), CD_D = new(92, 16, 22),
        LTH = new(120, 76, 44), LTH_L = new(158, 106, 64), LTH_D = new(78, 46, 26);

    // Mago — azul, púrpura, oro y madera
    private static readonly PixelColor
        HB = new(58, 82, 214), HB_L = new(102, 132, 248), HD = new(34, 50, 150), HD_D = new(20, 28, 92),
        RP = new(150, 70, 196), RP_L = new(190, 116, 232), RP_D = new(112, 46, 152), RD = new(68, 24, 98),
        SY = new(255, 218, 58), SY_L = new(255, 242, 166), SY_D = new(188, 148, 28),
        SW = new(158, 116, 66), SB = new(108, 72, 38), SB_D = new(70, 44, 22),
        BW = new(234, 238, 252), BW_D = new(178, 190, 222);

    // Pícaro — verde, cuero y acero
    private static readonly PixelColor
        HG2 = new(52, 164, 64), HG2_L = new(92, 204, 98), HG2_D = new(30, 112, 44), HG2_DD = new(18, 72, 30),
        LT = new(150, 98, 52), LT_L = new(192, 134, 80), LTD = new(104, 62, 32), LTDD = new(64, 36, 18),
        CK = new(50, 58, 74), CKL = new(74, 86, 108), CKD = new(32, 38, 50), CKDD = new(20, 24, 34),
        SS = new(190, 198, 216), SS_L = new(240, 246, 255), SS_D = new(110, 118, 140),
        BootDark = new(34, 20, 10);

    public static PixelSprite ForClass(Enums.CharacterClass cls) => cls switch
    {
        Enums.CharacterClass.Warrior => Warrior,
        Enums.CharacterClass.Mage => Mage,
        Enums.CharacterClass.Rogue => Rogue,
        _ => Warrior
    };
}