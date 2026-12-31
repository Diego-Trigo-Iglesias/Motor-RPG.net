namespace TextRPG.Core.PixelArt;

using static SpriteHelpers;

//  GUERRERO 64×64 — armadura completa, capa, escudo y espada
public static partial class PlayerSprites
{
    public static PixelSprite Warrior => _w.Value;
    private static readonly Lazy<PixelSprite> _w = new(() =>
    {
        var s = PixelSprite.Create(64, 64);

        // Capa (detrás del cuerpo)
        for (int i = 0; i < 35; i++)
        {
            int half = 12 + i / 3;
            Fill(s, 32 - half, 25 + i, half * 2, 1, CD);
        }
        Fill(s, 28, 46, 8, 12, CD_D);
        Fill(s, 14, 29, 3, 26, CD_D);
        Fill(s, 47, 29, 3, 26, CD_D);
        Fill(s, 18, 27, 5, 9, CP_L);
        Tri(s, 11, 60, 16, 53, 21, 60, CD_D);
        Tri(s, 43, 60, 48, 53, 53, 60, CD_D);
        Tri(s, 27, 60, 32, 54, 37, 60, CD_D);

        // Botas
        Fill(s, 16, 55, 12, 7, AD);
        Fill(s, 17, 55, 9, 1, AM);
        Fill(s, 13, 59, 15, 3, AD);
        Fill(s, 13, 59, 15, 1, AM_D);
        Fill(s, 13, 61, 15, 1, AD_D);
        Fill(s, 20, 56, 2, 2, HG); Set(s, 20, 56, HG_L);
        Fill(s, 36, 55, 12, 7, AD);
        Fill(s, 37, 55, 9, 1, AM);
        Fill(s, 36, 59, 15, 3, AD);
        Fill(s, 36, 59, 15, 1, AM_D);
        Fill(s, 36, 61, 15, 1, AD_D);
        Fill(s, 41, 56, 2, 2, HG); Set(s, 41, 56, HG_L);

        // Piernas (grebas)
        FillGrad(s, 18, 47, 10, 9, AM, AD);
        Fill(s, 19, 47, 2, 8, AS);
        Fill(s, 26, 47, 2, 8, AD_D);
        FillGrad(s, 36, 47, 10, 9, AM, AD);
        Fill(s, 37, 47, 2, 8, AS);
        Fill(s, 44, 47, 2, 8, AD_D);
        // Rodilleras
        Ellipse(s, 23, 51, 5, 4, AS);
        Fill(s, 20, 49, 5, 1, AS_L);
        Set(s, 23, 51, HG_L); Set(s, 22, 52, HG);
        Ellipse(s, 41, 51, 5, 4, AS);
        Fill(s, 38, 49, 5, 1, AS_L);
        Set(s, 41, 51, HG_L); Set(s, 40, 52, HG);
        Fill(s, 19, 54, 8, 1, AM_D); Fill(s, 37, 54, 8, 1, AM_D);

        // Torso (coraza)
        FillGrad(s, 19, 22, 27, 19, AS, AM);
        Fill(s, 20, 23, 2, 15, AS_L);
        Fill(s, 43, 23, 3, 16, AM_D);
        Fill(s, 31, 24, 1, 14, AM_D);
        Fill(s, 32, 24, 1, 14, AS);
        Fill(s, 20, 33, 7, 1, AM_D);
        Fill(s, 37, 33, 6, 1, AM_D);
        Set(s, 21, 25, HG_L); Set(s, 42, 25, HG_L);
        // Emblema del pecho
        Fill(s, 28, 28, 9, 9, HG_D);
        Fill(s, 29, 29, 7, 7, HG);
        Fill(s, 30, 30, 3, 2, HG_L);
        Fill(s, 31, 31, 3, 3, CP); Set(s, 32, 32, HR_L);
        // Gorjal y cuello
        Fill(s, 27, 19, 10, 4, SkinD);
        Fill(s, 28, 21, 8, 2, SkinDD);
        Fill(s, 24, 21, 16, 3, AM_D);
        Fill(s, 25, 21, 14, 1, AS_L);

        // Cinturón
        Fill(s, 19, 38, 27, 4, LTH);
        Fill(s, 20, 38, 25, 1, LTH_L);
        Fill(s, 19, 41, 27, 1, LTH_D);
        Fill(s, 28, 37, 9, 5, HG_D);
        Fill(s, 29, 38, 7, 3, HG);
        Fill(s, 30, 38, 2, 1, HG_L);
        Set(s, 32, 39, CP); Set(s, 33, 39, HR);

        // Tassets (faldones)
        Fill(s, 16, 42, 13, 6, AM);
        Fill(s, 17, 42, 3, 5, AS_L);
        Fill(s, 16, 47, 13, 1, AD);
        Fill(s, 17, 44, 11, 1, HG_D);
        Fill(s, 35, 42, 13, 6, AM);
        Fill(s, 45, 42, 2, 5, AD);
        Fill(s, 35, 47, 13, 1, AD);
        Fill(s, 36, 44, 11, 1, HG_D);

        // Brazo izquierdo (detrás del escudo)
        Fill(s, 8, 29, 9, 16, AM);
        Fill(s, 9, 29, 2, 15, AS);
        Fill(s, 15, 30, 2, 14, AM_D);
        Fill(s, 8, 38, 9, 1, HG_D);
        Fill(s, 8, 39, 9, 3, AS);
        Fill(s, 8, 39, 9, 1, AS_L);

        // Brazo derecho y guantelete
        Fill(s, 47, 29, 9, 16, AM);
        Fill(s, 48, 29, 2, 15, AS);
        Fill(s, 54, 30, 2, 14, AM_D);
        Fill(s, 47, 38, 9, 1, HG_D);
        Fill(s, 47, 39, 9, 3, AS);
        Fill(s, 47, 39, 9, 1, AS_L);
        Circle(s, 55, 46, 4, AM);
        Circle(s, 54, 45, 2, AS);
        Fill(s, 52, 49, 6, 1, AD);

        // Hombreras
        Ellipse(s, 16, 26, 9, 7, AM);
        Ellipse(s, 15, 24, 8, 5, AS);
        Fill(s, 10, 20, 9, 2, AS_L);
        Fill(s, 8, 31, 15, 2, AD);
        Fill(s, 8, 29, 14, 1, HG_D);
        Set(s, 13, 24, HG_L);
        Fill(s, 22, 24, 2, 6, AD_D);
        Ellipse(s, 48, 26, 9, 7, AM);
        Ellipse(s, 47, 24, 8, 5, AS);
        Fill(s, 42, 20, 9, 2, AS_L);
        Fill(s, 41, 31, 15, 2, AD);
        Fill(s, 42, 29, 14, 1, HG_D);
        Set(s, 46, 24, HG_L);
        Fill(s, 40, 24, 2, 6, AD_D);

        // Cabeza y yelmo
        Ellipse(s, 32, 12, 14, 11, AM);
        Ellipse(s, 31, 9, 11, 7, AS);
        Fill(s, 24, 4, 8, 2, AS_L);
        Fill(s, 23, 6, 2, 3, AS_L);
        // Rostro
        Fill(s, 25, 11, 14, 10, Skin);
        Fill(s, 25, 11, 14, 2, SkinD);
        Fill(s, 26, 13, 2, 6, SkinS);
        Fill(s, 27, 19, 10, 2, SkinD);
        Fill(s, 29, 20, 6, 1, SkinD);
        // Ojos y cejas
        Fill(s, 27, 14, 3, 2, EyeW); Set(s, 28, 15, EyeP);
        Fill(s, 35, 14, 3, 2, EyeW); Set(s, 36, 15, EyeP);
        Fill(s, 26, 13, 4, 1, HR_D);
        Fill(s, 35, 13, 4, 1, HR_D);
        Set(s, 31, 16, SkinD); Set(s, 32, 17, SkinD); Set(s, 31, 17, SkinD);
        Fill(s, 30, 18, 5, 1, SkinDD);
        // Guardas y visera
        Fill(s, 20, 10, 5, 12, AS);
        Fill(s, 24, 10, 1, 12, AM);
        Fill(s, 21, 11, 2, 10, AS_L);
        Fill(s, 20, 21, 5, 1, AD);
        Fill(s, 39, 10, 5, 12, AM);
        Fill(s, 39, 10, 1, 12, AS);
        Fill(s, 43, 11, 1, 10, AM_D);
        Fill(s, 39, 21, 5, 1, AD);
        Fill(s, 22, 8, 20, 3, AM);
        Fill(s, 23, 7, 18, 2, AS_L);
        Fill(s, 31, 9, 2, 8, AM);
        Fill(s, 31, 9, 1, 7, AS_L);
        Set(s, 24, 9, HG); Set(s, 39, 9, HG);
        // Penacho
        Fill(s, 29, 0, 6, 2, HR);
        Fill(s, 26, 2, 12, 3, HR);
        Fill(s, 29, 1, 3, 1, HR_L);
        Fill(s, 27, 2, 3, 1, HR_L);
        Fill(s, 33, 4, 7, 3, HR_D);
        Fill(s, 39, 5, 4, 3, HR_D);
        Fill(s, 22, 5, 5, 2, HR_D);
        Fill(s, 19, 7, 4, 2, HR_D);

        // Escudo (brazo izquierdo)
        Ellipse(s, 9, 43, 8, 12, AD);
        Ellipse(s, 9, 43, 7, 11, HG_D);
        Ellipse(s, 9, 43, 6, 9, AS);
        Ellipse(s, 7, 40, 2, 4, AS_L);
        Fill(s, 8, 37, 2, 12, HG);
        Fill(s, 5, 42, 8, 2, HG);
        Fill(s, 8, 41, 3, 3, CP); Set(s, 9, 42, HR_L);
        Fill(s, 3, 43, 1, 4, AM_D); Fill(s, 15, 42, 1, 5, AM_D);

        // Espada
        Tri(s, 59, 1, 57, 7, 61, 7, AS);
        Fill(s, 58, 7, 1, 31, AS_L);
        Fill(s, 59, 7, 1, 31, AS);
        Fill(s, 60, 7, 1, 31, AM_D);
        Set(s, 59, 3, AS_L); Set(s, 59, 4, AS_L); Set(s, 59, 5, AS_L); Set(s, 58, 5, AS_L);
        Fill(s, 52, 37, 12, 3, HG_D);
        Fill(s, 53, 37, 10, 1, HG_L);
        Fill(s, 53, 38, 10, 1, HG);
        Fill(s, 58, 40, 3, 7, LTH);
        Fill(s, 58, 40, 1, 7, LTH_L);
        Fill(s, 60, 40, 1, 7, LTH_D);
        Set(s, 59, 42, LTH_D); Set(s, 59, 44, LTH_D);
        Fill(s, 57, 47, 5, 3, HG_D);
        Fill(s, 58, 47, 3, 2, HG); Set(s, 58, 47, HG_L);

        Outline(s, Outl);
        return s;
    });
}