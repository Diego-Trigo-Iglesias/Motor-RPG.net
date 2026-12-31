namespace TextRPG.Core.PixelArt;

using static SpriteHelpers;

//  PÍCARO 64×64 — capucha verde, cuero, capa y dagas gemelas
public static partial class PlayerSprites
{
    public static PixelSprite Rogue => _r.Value;
    private static readonly Lazy<PixelSprite> _r = new(() =>
    {
        var s = PixelSprite.Create(64, 64);

        // Capa oscura detrás
        for (int i = 0; i < 33; i++)
        {
            int half = 12 + i / 3;
            Fill(s, 32 - half, 27 + i, half * 2, 1, i % 6 == 4 ? CKDD : CKD);
        }
        Fill(s, 16, 31, 3, 24, CKDD);
        Fill(s, 45, 31, 3, 24, CKDD);
        Fill(s, 19, 29, 5, 8, CKL);
        // Jirones de la capa
        Tri(s, 12, 59, 17, 52, 22, 59, CKDD);
        Tri(s, 42, 59, 47, 52, 52, 59, CKDD);

        // Botas
        Fill(s, 16, 55, 12, 7, LTDD);
        Fill(s, 17, 55, 8, 1, LTD);
        Fill(s, 13, 59, 15, 3, LTDD);
        Fill(s, 13, 59, 15, 1, LTD);
        Fill(s, 13, 61, 15, 1, BootDark);
        Fill(s, 20, 57, 2, 2, SS_D); Set(s, 20, 57, SS);
        Fill(s, 36, 55, 12, 7, LTDD);
        Fill(s, 37, 55, 8, 1, LTD);
        Fill(s, 36, 59, 15, 3, LTDD);
        Fill(s, 36, 59, 15, 1, LTD);
        Fill(s, 36, 61, 15, 1, BootDark);
        Fill(s, 41, 57, 2, 2, SS_D); Set(s, 41, 57, SS);

        // Piernas
        FillGrad(s, 18, 46, 10, 10, LT, LTD);
        Fill(s, 19, 46, 2, 9, LT_L);
        Fill(s, 26, 46, 2, 9, LTDD);
        FillGrad(s, 36, 46, 10, 10, LT, LTD);
        Fill(s, 37, 46, 2, 9, LT_L);
        Fill(s, 44, 46, 2, 9, LTDD);
        // Correas de las rodillas
        Fill(s, 18, 50, 10, 1, LTDD); Fill(s, 36, 50, 10, 1, LTDD);
        Set(s, 22, 50, HG2); Set(s, 40, 50, HG2);

        // Torso — chaleco de cuero
        FillGrad(s, 20, 24, 24, 17, LT, LTD);
        Fill(s, 21, 25, 2, 15, LT_L);
        Fill(s, 42, 25, 2, 15, LTDD);
        // Correas cruzadas
        DrawLine(s, 22, 26, 42, 39, LTDD);
        DrawLine(s, 23, 26, 42, 38, LTD);
        DrawLine(s, 42, 26, 22, 39, LTDD);
        DrawLine(s, 41, 26, 22, 38, LTD);
        Set(s, 32, 32, SS); Set(s, 31, 32, SS_L);
        // Cuello verde
        Fill(s, 26, 22, 12, 3, HG2_D);
        Fill(s, 27, 22, 10, 1, HG2);

        // Cinturón y bolsas
        Fill(s, 20, 40, 24, 4, LTDD);
        Fill(s, 21, 40, 22, 1, LTD);
        Fill(s, 29, 39, 6, 5, HG2_D);
        Fill(s, 30, 40, 4, 3, HG2);
        Set(s, 31, 40, HG2_L);
        Fill(s, 21, 43, 7, 4, LTD);
        Fill(s, 22, 43, 5, 1, LT);
        Set(s, 23, 44, SS_D);
        // Daga enfundada en la cadera
        Fill(s, 16, 42, 3, 9, SS_D);
        Fill(s, 16, 42, 1, 8, SS);
        Fill(s, 15, 41, 5, 2, LTDD);
        Set(s, 17, 51, SS_L);

        // Brazo izquierdo
        Fill(s, 9, 28, 9, 12, CK);
        Fill(s, 10, 28, 2, 11, CKL);
        Fill(s, 15, 29, 2, 11, CKD);
        Fill(s, 9, 38, 9, 3, LT);
        Fill(s, 9, 38, 9, 1, LT_L);
        Set(s, 13, 39, HG2);
        Circle(s, 12, 45, 4, CK);
        Circle(s, 12, 45, 2, Skin);
        Fill(s, 11, 46, 2, 2, SkinD);

        // Brazo derecho
        Fill(s, 46, 28, 9, 12, CK);
        Fill(s, 47, 28, 2, 11, CKL);
        Fill(s, 52, 29, 2, 11, CKD);
        Fill(s, 46, 38, 9, 3, LT);
        Fill(s, 46, 38, 9, 1, LT_L);
        Set(s, 50, 39, HG2);
        Circle(s, 52, 45, 4, CK);
        Circle(s, 52, 45, 2, Skin);
        Fill(s, 51, 46, 2, 2, SkinD);

        // Daga izquierda (hoja hacia abajo)
        Fill(s, 8, 43, 3, 3, LTDD);
        Fill(s, 6, 46, 7, 2, HG2_D);
        Fill(s, 7, 46, 5, 1, HG2);
        Fill(s, 8, 48, 3, 9, SS);
        Fill(s, 8, 48, 1, 9, SS_L);
        Fill(s, 10, 49, 1, 8, SS_D);
        Tri(s, 9, 59, 8, 57, 11, 57, SS);
        Set(s, 9, 58, SS_L);
        // Daga derecha (hoja hacia abajo)
        Fill(s, 53, 43, 3, 3, LTDD);
        Fill(s, 51, 46, 7, 2, HG2_D);
        Fill(s, 52, 46, 5, 1, HG2);
        Fill(s, 53, 48, 3, 9, SS);
        Fill(s, 53, 48, 1, 9, SS_L);
        Fill(s, 55, 49, 1, 8, SS_D);
        Tri(s, 54, 59, 53, 57, 56, 57, SS);
        Set(s, 54, 58, SS_L);

        // Cabeza y capucha
        Tri(s, 32, 0, 19, 11, 45, 11, HG2);
        Tri(s, 31, 2, 22, 11, 30, 11, HG2_L);
        Tri(s, 34, 3, 38, 11, 45, 11, HG2_D);
        Fill(s, 29, 0, 5, 2, HG2);
        Set(s, 28, 1, HG2_L); Set(s, 32, 1, HG2_D);
        Ellipse(s, 32, 13, 14, 10, HG2);
        Ellipse(s, 31, 11, 11, 7, HG2_L);
        Fill(s, 24, 14, 4, 8, HG2_D);
        Fill(s, 44, 13, 2, 8, HG2_D);
        Fill(s, 23, 19, 3, 5, HG2_D);
        Fill(s, 41, 19, 3, 5, HG2_D);
        // Abertura de la capucha y rostro en sombra
        Ellipse(s, 32, 16, 9, 8, HG2_DD);
        Fill(s, 26, 15, 12, 7, Skin);
        Fill(s, 26, 15, 12, 2, SkinD);
        Fill(s, 27, 17, 2, 4, SkinS);
        // Ojos
        Fill(s, 27, 17, 4, 2, EyeW); Set(s, 28, 18, EyeP); Set(s, 29, 18, EyeP);
        Fill(s, 33, 17, 4, 2, EyeW); Set(s, 34, 18, EyeP); Set(s, 35, 18, EyeP);
        Fill(s, 27, 16, 4, 1, HG2_DD);
        Fill(s, 33, 16, 4, 1, HG2_DD);
        Set(s, 31, 19, SkinD); Set(s, 32, 20, SkinD);
        // Pañuelo sobre el rostro
        Fill(s, 25, 21, 14, 4, HG2_D);
        Fill(s, 26, 21, 12, 1, HG2);
        Fill(s, 27, 23, 10, 1, HG2_DD);
        Fill(s, 24, 24, 6, 3, HG2_D);
        Fill(s, 34, 24, 6, 3, HG2_D);
        Set(s, 24, 25, HG2); Set(s, 35, 24, HG2);
        // Borde de la capucha
        Fill(s, 22, 13, 2, 8, HG2_L);
        Fill(s, 40, 14, 2, 7, HG2);

        Outline(s, Outl);
        return s;
    });
}