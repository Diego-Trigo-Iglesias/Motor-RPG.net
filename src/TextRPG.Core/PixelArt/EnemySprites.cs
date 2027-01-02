namespace TextRPG.Core.PixelArt;

using static SpriteHelpers;

/// Sprites de enemigos 32×32 con rampas de color, sombreado y contorno.
public static class EnemySprites
{
    //  Rata 32×32 
    public static PixelSprite Rat => _rat.Value;
    private static readonly Lazy<PixelSprite> _rat = new(() =>
    {
        var s = PixelSprite.Create(32, 32);
        // Cola
        Fill(s, 24, 19, 4, 2, C(226, 158, 150));
        Fill(s, 27, 17, 3, 2, C(226, 158, 150));
        Fill(s, 29, 14, 2, 4, C(200, 128, 124));
        Set(s, 30, 13, C(240, 184, 174));
        // Patas
        Fill(s, 7, 25, 5, 4, C(108, 74, 46));
        Fill(s, 17, 25, 5, 4, C(108, 74, 46));
        Fill(s, 6, 28, 4, 2, C(226, 158, 150));
        Fill(s, 16, 28, 4, 2, C(226, 158, 150));
        Set(s, 7, 29, C(240, 184, 174)); Set(s, 17, 29, C(240, 184, 174));
        // Cuerpo
        Ellipse(s, 15, 19, 11, 8, C(150, 110, 72));
        Ellipse(s, 16, 22, 8, 5, C(214, 186, 150));
        Ellipse(s, 10, 14, 6, 3, C(196, 160, 118));
        Fill(s, 6, 24, 18, 2, C(108, 74, 46));
        // Orejas
        Circle(s, 9, 7, 3, C(150, 110, 72));
        Circle(s, 15, 6, 3, C(128, 92, 60));
        Circle(s, 9, 7, 1, C(226, 158, 150));
        Circle(s, 15, 6, 1, C(200, 128, 124));
        // Cabeza y hocico
        Ellipse(s, 7, 15, 6, 5, C(150, 110, 72));
        Ellipse(s, 8, 13, 4, 2, C(196, 160, 118));
        Fill(s, 1, 16, 6, 4, C(164, 122, 82));
        Set(s, 1, 17, C(240, 184, 174));
        Set(s, 1, 18, C(200, 128, 124));
        // Ojo rojo y bigotes
        Fill(s, 6, 13, 3, 2, C(60, 20, 20));
        Set(s, 7, 14, C(240, 70, 56));
        Set(s, 8, 13, C(255, 150, 120));
        Set(s, 0, 19, C(214, 196, 176)); Set(s, 2, 20, C(214, 196, 176));
        // Dientes
        Set(s, 2, 19, C(246, 240, 220));
        Outline(s, C(26, 18, 22));
        return s;
    });

    //  Goblin 32×32 
    public static PixelSprite Goblin => _gob.Value;
    private static readonly Lazy<PixelSprite> _gob = new(() =>
    {
        var s = PixelSprite.Create(32, 32);
        // Orejas puntiagudas
        Tri(s, 9, 10, 0, 5, 8, 15, C(78, 166, 66));
        Tri(s, 8, 10, 3, 7, 8, 13, C(188, 110, 100));
        Tri(s, 23, 10, 32, 5, 24, 15, C(48, 120, 48));
        Tri(s, 24, 10, 29, 7, 24, 13, C(160, 90, 84));
        // Piernas y pies
        Fill(s, 11, 27, 4, 4, C(48, 120, 48));
        Fill(s, 17, 27, 4, 4, C(48, 120, 48));
        Fill(s, 10, 30, 6, 2, C(80, 50, 26));
        Fill(s, 16, 30, 6, 2, C(80, 50, 26));
        // Brazos
        Fill(s, 6, 18, 4, 8, C(78, 166, 66));
        Fill(s, 22, 17, 4, 8, C(48, 120, 48));
        Circle(s, 7, 26, 2, C(120, 200, 90));
        Circle(s, 24, 25, 2, C(78, 166, 66));
        // Cuerpo y taparrabos
        FillGrad(s, 11, 18, 11, 9, C(78, 166, 66), C(48, 120, 48));
        Fill(s, 13, 19, 3, 5, C(120, 200, 90));
        Fill(s, 10, 24, 13, 4, C(130, 86, 46));
        Fill(s, 11, 24, 11, 1, C(170, 120, 68));
        Fill(s, 10, 27, 13, 1, C(80, 50, 26));
        // Daga
        Fill(s, 27, 8, 2, 10, C(190, 198, 216));
        Fill(s, 27, 8, 1, 9, C(240, 246, 255));
        Tri(s, 28, 5, 26, 8, 29, 8, C(190, 198, 216));
        Fill(s, 25, 17, 6, 2, C(120, 78, 40));
        Fill(s, 27, 19, 2, 5, C(80, 50, 26));
        // Cabeza
        Ellipse(s, 16, 11, 9, 8, C(78, 166, 66));
        Ellipse(s, 13, 8, 5, 3, C(120, 200, 90));
        Fill(s, 21, 7, 4, 8, C(48, 120, 48));
        // Ojos
        Fill(s, 10, 10, 4, 2, C(60, 30, 20));
        Fill(s, 18, 10, 4, 2, C(60, 30, 20));
        Set(s, 11, 11, C(255, 210, 70)); Set(s, 12, 11, C(230, 50, 40));
        Set(s, 19, 11, C(255, 210, 70)); Set(s, 20, 11, C(230, 50, 40));
        Fill(s, 11, 8, 4, 1, C(36, 96, 40));
        Fill(s, 18, 8, 4, 1, C(36, 96, 40));
        // Nariz y boca
        Fill(s, 15, 12, 3, 2, C(48, 120, 48));
        Fill(s, 12, 15, 9, 2, C(40, 26, 22));
        Set(s, 13, 15, C(240, 226, 190)); Set(s, 15, 16, C(240, 226, 190)); Set(s, 18, 15, C(240, 226, 190));
        Set(s, 16, 17, C(170, 110, 96));
        Outline(s, C(18, 26, 18));
        return s;
    });

    //  Esqueleto 32×32 
    public static PixelSprite Skeleton => _skel.Value;
    private static readonly Lazy<PixelSprite> _skel = new(() =>
    {
        var s = PixelSprite.Create(32, 32);
        // Espada oxidada
        Fill(s, 26, 10, 2, 11, C(176, 180, 190));
        Fill(s, 26, 10, 1, 10, C(226, 230, 238));
        Set(s, 27, 13, C(150, 96, 56)); Set(s, 26, 17, C(150, 96, 56));
        Tri(s, 27, 7, 25, 10, 28, 10, C(210, 214, 224));
        Fill(s, 24, 20, 6, 2, C(150, 110, 60));
        Fill(s, 26, 22, 2, 3, C(96, 62, 34));
        // Piernas
        Fill(s, 13, 27, 3, 4, C(196, 194, 186));
        Fill(s, 17, 27, 3, 4, C(164, 162, 154));
        Fill(s, 12, 30, 4, 2, C(214, 212, 204));
        Fill(s, 17, 30, 4, 2, C(164, 162, 154));
        // Pelvis
        Fill(s, 12, 25, 9, 3, C(196, 194, 186));
        Fill(s, 12, 27, 9, 1, C(140, 138, 132));
        // Columna y costillas
        Fill(s, 15, 17, 2, 9, C(164, 162, 154));
        Fill(s, 10, 18, 12, 2, C(214, 212, 204));
        Fill(s, 11, 20, 11, 2, C(196, 194, 186));
        Fill(s, 11, 22, 10, 2, C(196, 194, 186));
        Fill(s, 12, 24, 8, 2, C(164, 162, 154));
        Fill(s, 15, 18, 2, 8, C(140, 138, 132));
        Set(s, 10, 18, C(244, 244, 236)); Set(s, 21, 18, C(244, 244, 236));
        // Brazos
        Circle(s, 9, 19, 3, C(214, 212, 204));
        Circle(s, 23, 19, 3, C(196, 194, 186));
        Fill(s, 6, 21, 3, 6, C(196, 194, 186));
        Fill(s, 7, 26, 3, 2, C(226, 224, 216));
        Fill(s, 23, 21, 3, 5, C(164, 162, 154));
        Fill(s, 23, 25, 4, 2, C(214, 212, 204));
        // Cráneo
        Ellipse(s, 16, 9, 8, 8, C(214, 212, 204));
        Ellipse(s, 13, 6, 4, 3, C(244, 244, 236));
        Fill(s, 21, 5, 3, 8, C(164, 162, 154));
        Fill(s, 12, 14, 9, 3, C(196, 194, 186));
        Fill(s, 12, 16, 9, 1, C(140, 138, 132));
        // Cuencas y ojos brillantes
        Ellipse(s, 12, 10, 2, 2, C(26, 26, 36));
        Ellipse(s, 20, 10, 2, 2, C(26, 26, 36));
        Set(s, 12, 10, C(120, 226, 255)); Set(s, 20, 10, C(120, 226, 255));
        Set(s, 11, 9, C(200, 244, 255));
        // Nariz y dientes
        Tri(s, 16, 12, 15, 15, 17, 15, C(26, 26, 36));
        Set(s, 14, 16, C(70, 66, 64)); Set(s, 16, 16, C(70, 66, 64)); Set(s, 18, 16, C(70, 66, 64));
        Outline(s, C(18, 16, 24));
        return s;
    });

    //  Orco 32×32 
    public static PixelSprite Orc => _orc.Value;
    private static readonly Lazy<PixelSprite> _orc = new(() =>
    {
        var s = PixelSprite.Create(32, 32);
        // Hacha de guerra
        Fill(s, 27, 6, 2, 21, C(104, 66, 34));
        Fill(s, 27, 6, 1, 20, C(150, 100, 54));
        Fill(s, 20, 5, 8, 8, C(176, 186, 204));
        Fill(s, 20, 5, 2, 8, C(226, 234, 248));
        Fill(s, 23, 7, 4, 4, C(126, 136, 156));
        Tri(s, 19, 4, 21, 8, 19, 12, C(226, 234, 248));
        Fill(s, 28, 7, 4, 4, C(110, 120, 140));
        // Piernas y botas
        Fill(s, 10, 26, 5, 5, C(56, 100, 44));
        Fill(s, 17, 26, 5, 5, C(56, 100, 44));
        Fill(s, 9, 30, 7, 2, C(66, 44, 24));
        Fill(s, 16, 30, 7, 2, C(66, 44, 24));
        Set(s, 10, 30, C(130, 96, 50)); Set(s, 17, 30, C(130, 96, 50));
        // Brazos
        Fill(s, 3, 20, 4, 8, C(56, 100, 44));
        Fill(s, 24, 20, 4, 8, C(56, 100, 44));
        Circle(s, 4, 28, 2, C(88, 140, 60));
        Circle(s, 26, 28, 2, C(88, 140, 60));
        // Torso acorazado
        FillGrad(s, 8, 17, 17, 10, C(88, 140, 60), C(56, 100, 44));
        Fill(s, 9, 18, 15, 7, C(104, 74, 42));
        Fill(s, 10, 18, 13, 1, C(150, 110, 66));
        Fill(s, 9, 23, 15, 2, C(66, 44, 24));
        Fill(s, 15, 19, 3, 4, C(176, 186, 204));
        Fill(s, 15, 19, 1, 3, C(226, 234, 248));
        // Cinturón
        Fill(s, 8, 25, 17, 2, C(66, 44, 24));
        Fill(s, 15, 25, 3, 2, C(150, 160, 176));
        // Hombreras con pinchos
        Ellipse(s, 7, 19, 4, 4, C(110, 120, 140));
        Fill(s, 4, 16, 6, 1, C(176, 186, 204));
        Tri(s, 4, 17, 3, 11, 7, 16, C(176, 186, 204));
        Ellipse(s, 25, 19, 4, 4, C(80, 88, 106));
        Fill(s, 23, 16, 5, 1, C(126, 136, 156));
        Tri(s, 27, 17, 28, 11, 24, 16, C(126, 136, 156));
        // Cabeza
        Ellipse(s, 16, 10, 8, 7, C(88, 140, 60));
        Ellipse(s, 13, 8, 4, 3, C(130, 180, 86));
        Fill(s, 21, 6, 3, 7, C(56, 100, 44));
        Fill(s, 10, 14, 13, 4, C(88, 140, 60));
        // Ojos y cejas
        Fill(s, 10, 8, 6, 1, C(36, 68, 30));
        Fill(s, 17, 8, 7, 1, C(36, 68, 30));
        Fill(s, 11, 10, 4, 2, C(70, 30, 20));
        Fill(s, 18, 10, 4, 2, C(70, 30, 20));
        Set(s, 12, 11, C(240, 60, 44)); Set(s, 13, 11, C(255, 170, 90));
        Set(s, 19, 11, C(240, 60, 44)); Set(s, 20, 11, C(255, 170, 90));
        // Nariz y colmillos
        Fill(s, 15, 11, 3, 2, C(56, 100, 44));
        Fill(s, 12, 14, 9, 2, C(36, 68, 30));
        Fill(s, 11, 15, 2, 4, C(240, 222, 166));
        Fill(s, 20, 15, 2, 4, C(226, 206, 150));
        Set(s, 11, 15, C(255, 246, 214)); Set(s, 20, 15, C(255, 246, 214));
        Outline(s, C(20, 22, 16));
        return s;
    });

    //  Dragón 32×32 
    public static PixelSprite Dragon => _dragon.Value;
    private static readonly Lazy<PixelSprite> _dragon = new(() =>
    {
        var s = PixelSprite.Create(32, 32);
        // Alas desplegadas
        Tri(s, 12, 15, 0, 4, 3, 22, C(90, 60, 110));
        Tri(s, 20, 15, 32, 4, 29, 22, C(66, 42, 86));
        Tri(s, 12, 16, 3, 8, 5, 20, C(130, 92, 150));
        Tri(s, 20, 16, 29, 8, 27, 20, C(104, 68, 124));
        DrawLine(s, 12, 15, 2, 6, C(52, 34, 70));
        DrawLine(s, 20, 15, 30, 6, C(46, 28, 62));
        // Cola
        Fill(s, 23, 27, 4, 3, C(220, 58, 46));
        Fill(s, 26, 25, 3, 3, C(160, 32, 34));
        Fill(s, 28, 21, 2, 5, C(220, 58, 46));
        Tri(s, 29, 21, 31, 16, 31, 22, C(240, 222, 170));
        // Patas y garras
        Fill(s, 10, 27, 5, 4, C(160, 32, 34));
        Fill(s, 17, 27, 5, 4, C(160, 32, 34));
        Set(s, 10, 30, C(240, 222, 170)); Set(s, 12, 30, C(240, 222, 170));
        Set(s, 18, 30, C(240, 222, 170)); Set(s, 20, 30, C(240, 222, 170));
        // Cuerpo
        Ellipse(s, 16, 22, 8, 8, C(220, 58, 46));
        Ellipse(s, 14, 20, 4, 5, C(252, 106, 80));
        Ellipse(s, 16, 24, 5, 5, C(250, 208, 116));
        Fill(s, 12, 22, 8, 1, C(214, 164, 72));
        Fill(s, 12, 25, 8, 1, C(214, 164, 72));
        Fill(s, 22, 17, 4, 8, C(160, 32, 34));
        // Cuernos
        Tri(s, 12, 6, 8, 0, 14, 3, C(240, 222, 170));
        Tri(s, 20, 6, 24, 0, 18, 3, C(214, 194, 144));
        Set(s, 9, 2, C(255, 244, 204)); Set(s, 23, 2, C(240, 222, 170));
        // Cabeza
        Ellipse(s, 16, 9, 7, 6, C(220, 58, 46));
        Ellipse(s, 14, 6, 4, 2, C(252, 106, 80));
        Ellipse(s, 16, 12, 5, 3, C(220, 58, 46));
        // Ojos amarillos
        Fill(s, 11, 8, 4, 2, C(255, 230, 70));
        Fill(s, 17, 8, 4, 2, C(255, 230, 70));
        Set(s, 13, 9, C(20, 16, 20)); Set(s, 18, 9, C(20, 16, 20));
        Set(s, 12, 8, C(255, 250, 190)); Set(s, 19, 8, C(255, 250, 190));
        // Hocico y dientes
        Set(s, 14, 12, C(100, 18, 24)); Set(s, 18, 12, C(100, 18, 24));
        Fill(s, 13, 14, 7, 1, C(100, 18, 24));
        Set(s, 14, 13, C(255, 246, 214)); Set(s, 18, 13, C(255, 246, 214));
        Outline(s, C(22, 14, 20));
        return s;
    });

    public static PixelSprite ForName(string name) => name switch
    {
        string n when n.Contains("Rata") || n.Contains("Rat") => Rat,
        string n when n.Contains("Goblin") => Goblin,
        string n when n.Contains("Esqueleto") || n.Contains("Skeleton") => Skeleton,
        string n when n.Contains("Orco") || n.Contains("Orc") => Orc,
        string n when n.Contains("Dragon") || n.Contains("Dragón") => Dragon,
        // Enemigos de mazmorra: mismo reparto que el cliente de escritorio.
        string n when n.Contains("Araña") || n.Contains("Spider") => Skeleton,
        string n when n.Contains("Berserker") => Orc,
        _ => Goblin
    };
}