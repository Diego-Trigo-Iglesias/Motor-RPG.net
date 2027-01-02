using Raylib_cs;
using TextRPG.Core.Rendering;
using static Raylib_cs.Raylib;

namespace TextRPG.Drawing;

/// <summary>Dibuja un sprite por piezas: el cuerpo y, girando desde su articulación, cabeza, brazos, arma, piernas, alas o cola.</summary>
public static class RigDraw
{
    /// <summary>
    /// Sprite centrado en (cx, cy) con lado <paramref name="size"/>. pose = giro y desplazamiento de cada pieza
    /// (null = reposo). walk/walkAmp = fase y fuerza de la zancada. Sin esqueleto dibuja la textura entera.
    /// </summary>
    public static void Draw(Dictionary<string, Texture2D> tex, string key, float cx, float cy, float size,
        float rot, float sx, float sy, Dictionary<string, Limb>? pose, Color tint, float walk = 0, float walkAmp = 0)
    {
        if (!tex.TryGetValue(key, out var whole)) return;
        float deg = rot * 180f / MathF.PI;
        var rig = SpriteRig.For(key);
        if (rig == null || !tex.TryGetValue(key + "/body", out var body))
        {
            float w = size * sx, h = size * sy;
            DrawTexturePro(whole, new(0, 0, whole.Width, whole.Height), new(cx, cy, w, h), new(w / 2f, h / 2f), deg, tint);
            return;
        }

        int s = rig.Size, hip = rig.Hip > 0 ? rig.Hip : s;
        // Con rodillas, encogerse es flexionarlas: baja el torso y se acortan las piernas, en vez de aplastar el sprite entero
        float legLen = s - 2 - hip;
        float crouch = rig.Hip > 0 && sy < 1 ? MathF.Min((1 - sy) * s * 0.5f, legLen / 3) : 0;
        if (rig.Hip > 0 && sy < 1) { sx = 1; sy = 1; }
        pose ??= rig.Idle((float)GetTime());
        // Zancada: cada pierna gira desde la cadera y se levanta al adelantarse
        float wk = Math.Clamp(walkAmp, 0, 1), stride = -MathF.Sin(walk) * 0.6f * wk, lift = MathF.Cos(walk) * 2 * wk;

        // Deja la matriz en el sistema de la pieza: primero el de aquella de la que cuelga
        void Place(RigPart part)
        {
            pose.TryGetValue(part.Name, out var t);
            int leg = part.Name == "legL" ? 1 : part.Name == "legR" ? -1 : 0;
            if (part.Parent != null) Place(rig.Part(part.Parent)!);
            else if (part.PivotY < hip) Rlgl.Translatef(0, crouch, 0);
            Rlgl.Translatef(part.PivotX + 0.5f + t.Dx, part.PivotY + 0.5f + t.Dy + (leg != 0 ? crouch - MathF.Max(0, leg * lift) : 0), 0);
            Rlgl.Rotatef((t.Rot + leg * stride) * 180f / MathF.PI, 0, 0, 1);
            if (leg != 0 && crouch > 0) Rlgl.Scalef(1, (legLen - crouch) / legLen, 1);
            Rlgl.Translatef(-part.PivotX - 0.5f, -part.PivotY - 0.5f, 0);
        }

        void Paint(bool back)
        {
            for (int i = rig.Parts.Length - 1; i >= 0; i--)
            {
                var part = rig.Parts[i];
                if (part.Back != back || !tex.TryGetValue(key + "/" + part.Name, out var layer)) continue;
                Rlgl.PushMatrix();
                Place(part);
                DrawTexture(layer, 0, 0, tint);
                Rlgl.PopMatrix();
            }
        }

        // Todo lo que sigue va en texels del sprite
        Rlgl.PushMatrix();
        Rlgl.Translatef(cx, cy, 0);
        Rlgl.Rotatef(deg, 0, 0, 1);
        Rlgl.Scalef(size * sx / s, size * sy / s, 1);
        Rlgl.Translatef(-s / 2f, -s / 2f, 0);
        Paint(true);
        if (hip < s) DrawTextureRec(body, new(0, hip, s, s - hip), new(0, hip), tint);
        DrawTextureRec(body, new(0, 0, s, hip), new(0, crouch), tint);
        Paint(false);
        Rlgl.PopMatrix();
    }
}
