namespace TextRPG.Core.PixelArt;

using static SpriteHelpers;

//  MAGO 64×64 — sombrero puntiagudo, barba blanca, túnica y bastón con orbe
public static partial class PlayerSprites
{
    public static PixelSprite Mage => _m.Value;
    private static readonly Lazy<PixelSprite> _m = new(() =>
    {
        var s = PixelSprite.Create(64, 64);

        // Capa corta detrás del cuerpo
        for (int i = 0; i < 28; i++)
        {
            int half = 14 + i / 2;
            Fill(s, 32 - half, 25 + i, half * 2, 1, RD);
        }
        Fill(s, 15, 29, 3, 20, RP_D);
        Fill(s, 46, 29, 3, 20, RP_D);

        // Túnica — cuerpo
        FillGrad(s, 18, 24, 28, 18, RP_L, RP);
        Fill(s, 19, 25, 2, 16, RP_L);
        Fill(s, 44, 25, 2, 16, RP_D);
        // Túnica — falda con vuelo
        for (int i = 0; i < 16; i++)
        {
            int half = 15 + i / 2;
            Fill(s, 32 - half, 44 + i, half * 2, 1, i % 5 == 3 ? RP_D : RP);
        }
        Fill(s, 20, 47, 3, 12, RP_L);
        Fill(s, 42, 47, 3, 12, RP_D);
        Fill(s, 27, 47, 2, 12, RP_D);
        Fill(s, 37, 47, 2, 12, RP_D);
        // Dobladillo dorado
        Fill(s, 11, 59, 42, 2, SY_D);
        Fill(s, 12, 59, 20, 1, SY);
        // Franja central con estrellas
        Fill(s, 31, 28, 2, 30, SY_D);
        Fill(s, 31, 28, 1, 30, SY);
        Set(s, 32, 33, SY_L); Set(s, 32, 40, SY_L); Set(s, 32, 52, SY_L);
        // Estrellas repartidas por la túnica
        Set(s, 20, 36, SY); Set(s, 21, 36, SY_L); Set(s, 20, 37, SY_L);
        Set(s, 43, 39, SY); Set(s, 44, 39, SY_L); Set(s, 44, 38, SY_L);
        Set(s, 17, 51, SY); Set(s, 18, 51, SY_L); Set(s, 17, 52, SY_L);
        Set(s, 46, 52, SY); Set(s, 47, 52, SY_L); Set(s, 47, 51, SY_L);
        Set(s, 25, 45, SY_D); Set(s, 39, 48, SY_D);
        // Cinturón
        Fill(s, 17, 41, 30, 3, RD);
        Fill(s, 17, 41, 30, 1, RP_D);
        Fill(s, 29, 40, 6, 5, SY_D);
        Fill(s, 30, 41, 4, 3, SY);
        Set(s, 31, 41, SY_L);
        // Cuello / esclavina
        Fill(s, 22, 23, 20, 4, RP_L);
        Fill(s, 24, 22, 16, 2, RP);
        Fill(s, 22, 26, 20, 1, RP_D);
        Set(s, 24, 25, SY); Set(s, 39, 25, SY);

        // Manga izquierda
        Fill(s, 10, 26, 11, 8, RP);
        Fill(s, 8, 33, 14, 10, RP);
        Fill(s, 9, 33, 2, 9, RP_L);
        Fill(s, 10, 37, 12, 1, RP_D);
        Fill(s, 14, 41, 8, 2, SY_D);
        Circle(s, 14, 45, 4, Skin);
        Circle(s, 13, 44, 2, SkinS);
        Set(s, 17, 47, SkinD);

        // Manga derecha
        Fill(s, 43, 26, 11, 8, RP);
        Fill(s, 42, 33, 14, 10, RP);
        Fill(s, 54, 34, 2, 8, RP_D);
        Fill(s, 42, 37, 12, 1, RP_D);
        Fill(s, 44, 41, 8, 2, SY_D);

        // Cabeza
        Fill(s, 26, 15, 12, 8, Skin);
        Fill(s, 26, 15, 12, 1, SkinD);
        Fill(s, 27, 17, 2, 4, SkinS);
        Fill(s, 28, 22, 8, 1, SkinD);
        // Cejas y ojos
        Fill(s, 27, 17, 4, 1, BW);
        Fill(s, 34, 17, 4, 1, BW);
        Fill(s, 27, 18, 3, 2, EyeW); Set(s, 28, 19, EyeP);
        Fill(s, 34, 18, 3, 2, EyeW); Set(s, 35, 19, EyeP);
        // Nariz
        Fill(s, 31, 20, 3, 2, SkinD);
        Set(s, 32, 20, SkinS);
        // Barba y bigote
        Fill(s, 25, 22, 14, 5, BW);
        Fill(s, 27, 27, 10, 5, BW);
        Fill(s, 29, 32, 6, 4, BW);
        Fill(s, 36, 23, 3, 5, BW_D);
        Fill(s, 34, 28, 3, 5, BW_D);
        Fill(s, 33, 33, 2, 4, BW_D);
        Fill(s, 28, 23, 6, 2, BW);
        Set(s, 27, 24, BW); Set(s, 36, 24, BW);
        Fill(s, 31, 25, 3, 1, SkinDD);
        Fill(s, 26, 26, 2, 2, BW_D);
        Fill(s, 37, 27, 2, 2, BW_D);

        // Sombrero — ala
        Ellipse(s, 32, 16, 17, 4, HD);
        Ellipse(s, 32, 15, 16, 3, HB);
        Fill(s, 20, 14, 10, 1, HB_L);
        Fill(s, 41, 15, 6, 1, HD_D);
        // Sombrero — copa
        Tri(s, 32, 0, 23, 15, 41, 15, HB);
        Tri(s, 32, 2, 25, 15, 31, 15, HB_L);
        Tri(s, 33, 5, 36, 15, 41, 15, HD);
        Fill(s, 33, 0, 5, 2, HB); Set(s, 36, 1, HB_L); Set(s, 37, 2, HD);
        // Cinta del sombrero
        Fill(s, 24, 11, 16, 3, RP);
        Fill(s, 24, 11, 16, 1, RP_L);
        Set(s, 31, 12, SY); Set(s, 32, 12, SY_L); Set(s, 33, 12, SY);
        Set(s, 32, 13, SY_D);

        // Bastón con orbe
        Fill(s, 53, 17, 3, 43, SW);
        Fill(s, 53, 17, 1, 43, SY_D);
        Fill(s, 55, 17, 1, 43, SB_D);
        Fill(s, 53, 33, 3, 6, SB);
        Set(s, 54, 35, SB_D); Set(s, 54, 37, SB_D);
        Fill(s, 52, 59, 4, 2, SB_D);
        Circle(s, 54, 12, 5, SY_D);
        Circle(s, 54, 12, 4, SY);
        Circle(s, 53, 11, 2, SY_L);
        Set(s, 52, 10, BW);
        Set(s, 54, 5, SY_L); Set(s, 49, 11, SY_L); Set(s, 60, 13, SY_L);
        Set(s, 50, 8, SY); Set(s, 59, 9, SY); Set(s, 48, 15, SY); Set(s, 60, 17, SY);
        Set(s, 54, 20, SY_D);
        // Mano derecha sobre el bastón
        Circle(s, 50, 44, 4, Skin);
        Circle(s, 49, 43, 2, SkinS);
        Set(s, 53, 46, SkinD);
        Fill(s, 48, 47, 5, 1, SkinD);

        Outline(s, Outl);
        return s;
    });
}