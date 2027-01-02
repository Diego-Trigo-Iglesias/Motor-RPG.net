/// <summary>
/// Sistema de efectos visuales con estado propio (partículas, textos flotantes,
/// animación de viaje 3D con túnel en perspectiva y coreografía de combate 1.6.0).
/// CLASES (no structs) para permitir mutación directa en Update() — evitando el bug
/// clásico de copia por valor en List&lt;T&gt; con structs.
/// </summary>

using Vector2 = System.Numerics.Vector2;
using Raylib_cs;
using TextRPG.Core;
using TextRPG.Core.Engine;
using TextRPG.Core.Models;
using TextRPG.Core.Rendering;
using static Raylib_cs.Raylib;
using static TextRPG.Core.Rendering.SpriteRig;

namespace TextRPG.Drawing;

/// <summary>Efectos visuales: partículas, floating text, flash, shake, animaciones de viaje 3D y combate épico por clase.</summary>
public sealed class Effects
{
    private readonly List<Particle> _parts = new();
    private readonly List<FloatText> _floats = new();
    private float _shakeI, _shakeT, _flashA;
    private Color _flashCol;
    public float AtkAnim { get; private set; }
    public bool AtkIsCrit { get; private set; }
    public float HitAnim { get; private set; }
    private int _combatRound;
    /// <summary>Ponerla a 0 es empezar un combate: se olvida la ronda anterior, o el enemigo nuevo heredaría la muerte del último y no se vería.</summary>
    public int CombatRound
    {
        get => _combatRound;
        set { _combatRound = value; if (value == 0) { FxDur = 0; FxT = 0; FxActive = false; } }
    }

    private const float AtkDur = 0.3f, HitDur = 0.5f;

    //  Combate 1.6.0: línea de tiempo, posturas y efectos por clase 
    public string FxClass { get; private set; } = "warrior";
    public string FxAction { get; private set; } = "attack";
    public float FxT { get; private set; }
    public float FxDur { get; private set; }
    public bool FxActive { get; private set; }
    public bool Crit { get; private set; }
    public bool EnemyDodged { get; private set; }
    public bool PlayerDodged { get; private set; }
    public bool EnemyStunned { get; private set; }
    public bool IgnoredShield { get; private set; }
    public bool ShieldActive { get; private set; }
    public bool EnemyEnraged { get; private set; }
    public bool BossBreath { get; private set; }
    public bool Defending { get; private set; }
    public bool EnemyDead { get; private set; }
    public bool EnemyActs { get; private set; }
    public int DamageToEnemy { get; private set; }
    public int DamageToPlayer { get; private set; }

    private string _eType = "lunge";
    private float _hitAt = -1f, _pDur, _enemyStart = -1f, _eDur, _eHit, _hitPlayerAt = -1f;
    private bool _evHitEnemy, _evHitPlayer;
    private const float DashX = 450f, RogueBehindX = 640f;

    //  Travel animation state 
    private float _travelT, _travelDur;
    private bool _isTraveling;
    private string _travelFromLoc = "", _travelToLoc = "";

    // Paletas de colores por localización para la transición
    private static readonly Dictionary<string, (Color Primary, Color Secondary)> LocPalette = new()
    {
        ["village"] = (C(55, 38, 22), C(255, 210, 80)),
        ["forest"]  = (C(10, 22, 6), C(50, 150, 45)),
        ["cave"]    = (C(6, 4, 8), C(60, 140, 230)),
        ["ruins"]   = (C(45, 30, 16), C(255, 200, 70)),
        ["delta"]   = (C(14, 10, 24), C(80, 200, 180)),
        ["dungeon"] = (C(8, 2, 12), C(255, 100, 20)),
    };

    private static Color C(int r, int g, int b, int a = 255) => new((byte)r, (byte)g, (byte)b, (byte)a);
    private static byte A(float v) => (byte)Math.Clamp(v, 0, 255);

    /// <summary>Inicia la animación de viaje entre dos localizaciones.</summary>
    public void PlayTravel(string fromLoc, string toLoc, float duration = 2.0f)
    {
        _isTraveling = true;
        _travelT = 0;
        _travelDur = duration;
        _travelFromLoc = fromLoc;
        _travelToLoc = toLoc;

        // Generar partículas de transición (estrellas / chispas)
        var rng = Random.Shared;
        for (int i = 0; i < 60; i++)
        {
            float angle = (float)(rng.NextDouble() * MathF.PI * 2);
            float speed = 80 + (float)rng.NextDouble() * 200;
            _parts.Add(new Particle
            {
                X = 480, Y = 300,
                Vx = MathF.Cos(angle) * speed,
                Vy = MathF.Sin(angle) * speed - 50,
                Life = 0.5f + (float)rng.NextDouble() * 1.0f,
                MLife = 1.5f,
                Col = C(200 + rng.Next(55), 200 + rng.Next(55), 200 + rng.Next(55)),
                Sz = 2 + rng.Next(3)
            });
        }
    }

    public bool IsTraveling => _isTraveling;
    public float TravelProgress => _isTraveling ? Math.Clamp(_travelT / _travelDur, 0, 1) : 1f;

    public (string From, string To) GetTravelLocs() => (_travelFromLoc, _travelToLoc);

    //  Attack / Victory 
    public void PlayAttack(CombatRound r, string classKey = "warrior", string enemyBehavior = "Normal", bool enemyDead = false)
    {
        _shakeI = r.IsCritical ? 10f : 4f; _shakeT = r.IsCritical ? 0.35f : 0.18f;
        _flashA = r.IsCritical ? 0.55f : 0.22f;
        _flashCol = r.IsCritical ? C(255, 200, 50) : C(255, 255, 255);
        AtkAnim = AtkDur;
        HitAnim = HitDur;
        AtkIsCrit = r.IsCritical;
        CombatRound++;

        // 1.6.0: coreografía por clase y acción
        FxClass = classKey == "mage" || classKey == "rogue" ? classKey : "warrior";
        FxAction = r.WasClassSkill ? "skill" : r.WasHeavyAttack ? "heavy" : r.PlayerDefended ? "defend" : "attack";
        Crit = r.IsCritical;
        EnemyDodged = r.EnemyDodged;
        PlayerDodged = r.PlayerDodged;
        EnemyStunned = r.EnemyStunned;
        IgnoredShield = r.IgnoredShield;
        ShieldActive = r.ShieldActive;
        EnemyEnraged = r.EnemyIsEnraged;
        BossBreath = r.BossIsUnleashing;
        Defending = r.PlayerDefended || FxAction == "defend";
        EnemyDead = enemyDead;
        EnemyActs = !enemyDead && !r.EnemyStunned;
        DamageToEnemy = r.PlayerDamage;
        DamageToPlayer = r.EnemyDamage;

        string beh = (enemyBehavior ?? "Normal").ToLowerInvariant();
        _eType = r.BossIsUnleashing ? "breath" : beh.StartsWith("venom") ? "venom" : r.EnemyIsEnraged ? "heavy" : "lunge";
        if (!EnemyActs) _eType = "none";

        if (FxAction == "defend") { _hitAt = -1f; _pDur = 0.24f; }
        else if (FxClass == "mage")
        {
            if (FxAction == "skill") { _hitAt = 0.86f; _pDur = 1.18f; }
            else if (FxAction == "heavy") { _hitAt = 0.60f; _pDur = 0.92f; }
            else { _hitAt = 0.46f; _pDur = 0.70f; }
        }
        else if (FxClass == "rogue")
        {
            if (FxAction == "skill") { _hitAt = 0.28f; _pDur = 0.78f; }
            else if (FxAction == "heavy") { _hitAt = 0.20f; _pDur = 0.58f; }
            else { _hitAt = 0.15f; _pDur = 0.48f; }
        }
        else
        {
            if (FxAction == "skill") { _hitAt = 0.24f; _pDur = 0.80f; }
            else if (FxAction == "heavy") { _hitAt = 0.40f; _pDur = 0.68f; }
            else { _hitAt = 0.20f; _pDur = 0.52f; }
        }

        _eDur = _eType == "breath" ? 1.02f : _eType == "heavy" ? 0.72f : 0.58f;
        _eHit = _eType == "breath" ? 0.52f : _eType == "heavy" ? 0.40f : 0.28f;
        _enemyStart = EnemyActs ? (FxAction == "defend" ? 0.34f : _pDur + 0.08f) : -1f;
        _hitPlayerAt = EnemyActs ? _enemyStart + _eHit : -1f;
        if (EnemyActs) FxDur = _enemyStart + _eDur + 0.10f;
        else if (enemyDead) FxDur = MathF.Max(_hitAt, _pDur) + 0.86f;
        else FxDur = MathF.Max(_hitAt, _pDur) + 0.70f;
        if (FxAction == "defend" && !EnemyActs) FxDur = 0.9f;

        FxT = 0;
        FxActive = true;
        _evHitEnemy = false;
        _evHitPlayer = false;

        if (enemyDead)
        {
            Spawn(768, 140, C(255, 190, 110), 24);
        }
    }

    private void FirePlayerHit()
    {
        if (EnemyDodged)
        {
            AddFloat(Loc.T("¡ESQUIVADO!"), false, 768, 116);
            Spawn(778, 150, C(190, 206, 230), 6);
            return;
        }
        _shakeI = MathF.Max(_shakeI, Crit ? 12f : 6f);
        _shakeT = MathF.Max(_shakeT, Crit ? 0.3f : 0.18f);
        _flashA = MathF.Max(_flashA, Crit ? 0.5f : 0.28f);
        _flashCol = Crit ? C(255, 220, 120) : C(255, 255, 255);
        HitAnim = HitDur;
        Spawn(768, 140, Crit ? C(255, 220, 100) : C(255, 232, 200), Crit ? 42 : 20);
        if (IgnoredShield) Spawn(742, 140, C(180, 235, 255), 16);
        if (DamageToEnemy > 0) AddFloat(DamageToEnemy.ToString(), Crit, 768, 108);
        if (Crit) AddFloat(Loc.T("¡CRÍTICO!"), true, 768, 84);
    }

    private void FireEnemyHit()
    {
        if (PlayerDodged)
        {
            AddFloat(Loc.T("¡ESQUIVADO!"), false, 192, 116);
            Spawn(200, 160, C(190, 220, 240), 6);
            return;
        }
        _shakeI = MathF.Max(_shakeI, 10f);
        _shakeT = MathF.Max(_shakeT, 0.24f);
        _flashA = MathF.Max(_flashA, Defending ? 0.2f : 0.36f);
        _flashCol = Defending ? C(140, 200, 255) : C(255, 80, 60);
        HitAnim = HitDur;
        if (Defending)
        {
            Spawn(214, 140, C(150, 220, 255), 18);
            AddFloat(DamageToPlayer > 0 ? (-DamageToPlayer).ToString() : Loc.T("BLOQUEADO"), false, 192, 108);
        }
        else
        {
            Spawn(192, 140, _eType == "venom" ? C(140, 230, 90) : _eType == "breath" ? C(255, 170, 60) : C(255, 110, 90), _eType == "breath" ? 32 : 22);
            if (DamageToPlayer > 0) AddFloat("-" + DamageToPlayer, false, 192, 108);
        }
    }

    public void PlayVictory()
    {
        _flashA = 1.2f; _flashCol = C(255, 210, 50);
        _shakeI = 6f; _shakeT = 0.5f;
        Spawn(480, 200, C(255, 200, 50), 40);
        for (int i = 0; i < 6; i++)
            AddFloat("+", false, 480 + (i - 3) * 35, 150 - Math.Abs(i - 3) * 15);
    }

    //  Update 
    public void Update(float dt)
    {
        _shakeT -= dt; if (_shakeT < 0) _shakeT = 0;
        _flashA -= dt * 3; if (_flashA < 0) _flashA = 0;
        AtkAnim -= dt; if (AtkAnim < 0) AtkAnim = 0;
        HitAnim -= dt; if (HitAnim < 0) HitAnim = 0;

        if (FxActive)
        {
            FxT += dt;
            if (_hitAt >= 0 && !_evHitEnemy && FxT >= _hitAt)
            {
                _evHitEnemy = true;
                FirePlayerHit();
            }
            if (_hitPlayerAt >= 0 && !_evHitPlayer && FxT >= _hitPlayerAt)
            {
                _evHitPlayer = true;
                FireEnemyHit();
            }
            if (FxT >= FxDur) { FxT = FxDur; FxActive = false; }
        }

        if (_isTraveling)
        {
            _travelT += dt;
            if (_travelT >= _travelDur)
                _isTraveling = false;
        }

        for (int i = _parts.Count - 1; i >= 0; i--)
        {
            var p = _parts[i];
            p.Life -= dt;
            if (p.Life <= 0) { _parts.RemoveAt(i); continue; }
            p.X += p.Vx * dt; p.Y += p.Vy * dt; p.Vy += 400 * dt;
        }
        for (int i = _floats.Count - 1; i >= 0; i--)
        {
            var f = _floats[i];
            f.Life -= dt;
            if (f.Life <= 0) { _floats.RemoveAt(i); continue; }
            f.Y -= dt * 55;
        }
    }

    //  Draw 
    public void Draw(int sw, int sh)
    {
        if (_flashA > 0)
            DrawRectangle(0, 0, sw, sh, C(_flashCol.R, _flashCol.G, _flashCol.B, (byte)(_flashA * 180)));

        for (int i = 0; i < _parts.Count; i++)
        {
            var p = _parts[i];
            float a = Math.Clamp(p.Life / p.MLife, 0, 1);
            DrawCircle((int)p.X, (int)p.Y, p.Sz * a, C(p.Col.R, p.Col.G, p.Col.B, (byte)(a * 200)));
        }

        foreach (var f in _floats)
        {
            float a = Math.Clamp(f.Life / f.MaxLife, 0, 1);
            int sz = f.Critical ? 24 : 18;
            var c = f.Critical ? C(255, 160, 40) : C(225, 230, 240);
            DrawTC(f.Text, (int)f.X, (int)f.Y, sz, C(c.R, c.G, c.B, (byte)(a * 255)));
        }
    }

    //  Draw Travel particles 
    /// <summary>Dibuja partículas de transición para la animación de viaje.</summary>
    public void DrawTravel(int sw, int sh)
    {
        if (!_isTraveling) return;
    }

    public float ShakeX => _shakeT > 0 ? MathF.Sin(_shakeT * 130) * _shakeI : 0;
    public float ShakeY => _shakeT > 0 ? MathF.Cos(_shakeT * 150) * _shakeI * 0.6f : 0;

    // ══════════════════════════════════════════════════════════════════
    //  COMBATE 1.6.0 — posturas y efectos por clase/acción (Raylib)
    // ══════════════════════════════════════════════════════════════════

    private static float Clamp01(float v) => v < 0 ? 0 : (v > 1 ? 1 : v);
    private static float LerpF(float a, float b, float t) => a + (b - a) * t;
    private static float EaseOut(float t) { t = Clamp01(t); return 1 - MathF.Pow(1 - t, 3); }
    private static float EaseIn(float t) { t = Clamp01(t); return t * t * t; }
    private static float EaseInOut(float t) { t = Clamp01(t); return t < 0.5f ? 4 * t * t * t : 1 - MathF.Pow(-2 * t + 2, 3) / 2; }
    private static float EaseOutBack(float t) { t = Clamp01(t); const float c1 = 1.70158f, c3 = c1 + 1; return 1 + c3 * MathF.Pow(t - 1, 3) + c1 * MathF.Pow(t - 1, 2); }
    private static float Phase(float t, float start, float dur) => dur <= 0 ? (t >= start ? 1 : 0) : Clamp01((t - start) / dur);

    public (float dx, float dy, float rot, float sx, float sy, float alpha, bool vis, float ghosts) GetPlayerPose(float t)
    {
        float dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, alpha = 1, ghosts = 0;
        bool vis = true;
        if (FxDur <= 0) return (dx, dy, rot, sx, sy, alpha, vis, ghosts);
        float hitAt = _hitAt, pDur = _pDur;
        float time = (float)GetTime();

        if (FxAction == "defend")
        {
            float k = EaseOut(Phase(t, 0.02f, 0.2f));
            sy = 1 - 0.06f * k; sx = 1 + 0.05f * k; dx = -5 * k;
        }
        else if (FxClass == "warrior")
        {
            if (FxAction == "attack")
            {
                if (t < 0.10f) { float k = EaseOut(t / 0.10f); dx = -14 * k; rot = -0.07f * k; sy = 1 - 0.05f * k; sx = 1 + 0.04f * k; }
                else if (t < hitAt) { float k = EaseOut((t - 0.10f) / (hitAt - 0.10f)); dx = LerpF(-14, DashX, k); rot = -0.1f; sy = 0.96f; sx = 1.06f; ghosts = k; }
                else if (t < 0.34f) { float k = EaseOut(Phase(t, hitAt, 0.14f)); dx = DashX + 12 * k; rot = 0.07f * k; sx = 1 + 0.04f * MathF.Sin(k * MathF.PI); sy = 1; }
                else { float k = EaseInOut(Phase(t, 0.34f, MathF.Max(0.01f, pDur - 0.34f))); dx = LerpF(DashX + 12, 0, k); rot = 0.05f * (1 - k); }
            }
            else if (FxAction == "heavy")
            {
                if (t < 0.10f) { float k = EaseOut(t / 0.10f); sy = 1 - 0.13f * k; sx = 1 + 0.11f * k; dy = 5 * k; rot = -0.06f * k; }
                else if (t < hitAt)
                {
                    float k = (t - 0.10f) / (hitAt - 0.10f);
                    dx = LerpF(0, DashX - 10, EaseInOut(k) * 0.55f + k * 0.45f);
                    dy = -MathF.Sin(k * MathF.PI) * 132 + 8 * k * k;
                    rot = LerpF(-0.34f, 0.32f, k);
                    sx = 1.05f; sy = 0.95f; ghosts = k > 0.25f ? 0.6f : 0;
                }
                else if (t < hitAt + 0.09f)
                {
                    float k = Phase(t, hitAt, 0.09f);
                    dx = DashX - 10;
                    sy = 1 - 0.17f * MathF.Sin(k * MathF.PI);
                    sx = 1 + 0.13f * MathF.Sin(k * MathF.PI);
                    rot = 0.30f * (1 - k);
                }
                else
                {
                    float k = EaseInOut(Phase(t, hitAt + 0.09f, MathF.Max(0.01f, pDur - hitAt - 0.09f)));
                    dx = LerpF(DashX - 10, 0, k);
                    rot = 0.06f * (1 - k);
                }
            }
            else
            {
                if (t < 0.08f) { float k = EaseOut(t / 0.08f); dx = -12 * k; sy = 1 - 0.09f * k; sx = 1 + 0.07f * k; }
                else if (t < hitAt) { float k = EaseIn((t - 0.08f) / (hitAt - 0.08f)); dx = LerpF(-12, DashX + 4, k); rot = -0.13f; sx = 1.1f; sy = 0.94f; ghosts = 1; }
                else if (t < 0.46f) { float k = EaseOut(Phase(t, hitAt, 0.22f)); dx = DashX + 4 + 6 * k; rot = 0.05f; }
                else { float k = EaseInOut(Phase(t, 0.46f, MathF.Max(0.01f, pDur - 0.46f))); dx = LerpF(DashX + 10, 0, k); }
            }
        }
        else if (FxClass == "mage")
        {
            float castAt = FxAction == "skill" ? 0.62f : (FxAction == "heavy" ? 0.34f : 0.22f);
            if (t < castAt)
            {
                float k = EaseOut(t / castAt);
                dy = -(FxAction == "heavy" ? 7 : 5) * k;
                rot = -0.05f * k;
            }
            else if (FxAction == "skill")
            {
                if (t < hitAt) { dy = -5 + MathF.Sin(time * 18) * 1.5f; rot = -0.04f; sx = 1.04f; sy = 0.97f; }
                else { float k = EaseOut(Phase(t, hitAt, MathF.Max(0.01f, pDur - hitAt))); dx = -8 * MathF.Sin(k * MathF.PI); }
            }
            else
            {
                if (t < hitAt) { float k = Phase(t, castAt, hitAt - castAt); dx = FxAction == "heavy" ? -10 * MathF.Sin(k * MathF.PI) : 0; sx = 1.04f; sy = 0.97f; }
                else { float k = EaseOut(Phase(t, hitAt, MathF.Max(0.01f, pDur - hitAt))); dx = -8 * MathF.Sin(k * MathF.PI); }
            }
        }
        else
        {
            if (FxAction == "attack")
            {
                if (t < 0.04f) { float k = t / 0.04f; sx = 1.06f; sy = 0.94f; }
                else if (t < 0.14f) { float k = EaseOut((t - 0.04f) / 0.10f); dx = LerpF(0, DashX, k); rot = -0.17f; sx = 1.07f; sy = 0.92f; ghosts = 1; }
                else if (t < 0.28f) { float k = Phase(t, 0.14f, 0.14f); dx = DashX + 10 * k; rot = LerpF(-0.17f, 0.12f, k); }
                else { float k = EaseInOut(Phase(t, 0.28f, MathF.Max(0.01f, pDur - 0.28f))); dx = LerpF(DashX + 10, 0, k); ghosts = k < 0.5f ? 1 : 0; }
            }
            else if (FxAction == "heavy")
            {
                if (t < 0.08f) { float k = t / 0.08f; alpha = 1 - k; sy = 1 - 0.14f * k; sx = 1 + 0.09f * k; }
                else if (t < 0.10f) { vis = false; }
                else if (t < hitAt) { float k = EaseOut((t - 0.10f) / (hitAt - 0.10f)); dx = LerpF(RogueBehindX, DashX - 70, k); rot = -0.22f; ghosts = 1; }
                else if (t < 0.30f) { float k = Phase(t, hitAt, 0.10f); dx = DashX - 70 + 12 * k; rot = 0.16f; }
                else { float k = EaseInOut(Phase(t, 0.30f, MathF.Max(0.01f, pDur - 0.30f))); dx = LerpF(DashX - 60, 0, k); dy = -MathF.Sin(k * MathF.PI) * 50; ghosts = k < 0.6f ? 1 : 0; }
            }
            else
            {
                if (t < 0.08f) { float k = t / 0.08f; alpha = 1 - k; sy = 1 - 0.16f * k; sx = 1 + 0.08f * k; }
                else if (t < 0.14f) { vis = false; }
                else if (t < hitAt) { float k = EaseOut((t - 0.14f) / (hitAt - 0.14f)); dx = LerpF(RogueBehindX, DashX + 40, k); rot = -0.2f; ghosts = 1; }
                else if (t < 0.42f) { dx = DashX + 40 + 14 * Phase(t, hitAt, 0.14f); rot = 0.14f; }
                else if (t < 0.50f) { float k = Phase(t, 0.42f, 0.08f); dx = DashX + 54; alpha = 1 - k; }
                else if (t < 0.58f) { vis = false; }
                else { float k = Phase(t, 0.58f, 0.10f); dx = 0; alpha = k; dy = 6 * (1 - k); }
            }
        }
        if (PlayerDodged && _hitPlayerAt >= 0)
        {
            float k = Phase(t, _hitPlayerAt - 0.10f, 0.36f);
            if (k > 0 && k < 1) { float s = MathF.Sin(k * MathF.PI); dx -= 54 * s; dy -= 34 * s; rot -= 0.36f * s; }
        }
        return (dx, dy, rot, sx, sy, alpha, vis, ghosts);
    }

    public (float dx, float dy, float rot, float sx, float sy, float alpha, bool vis) GetEnemyPose(float t)
    {
        float dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, alpha = 1;
        bool vis = true;
        if (FxDur <= 0) return (dx, dy, rot, sx, sy, alpha, vis);
        float time = (float)GetTime();

        if (_hitAt >= 0 && t >= _hitAt && !EnemyDodged)
        {
            float kb = 1 - EaseOut(Phase(t, _hitAt, 0.30f));
            dx += 26 * kb;
            rot += 0.12f * kb;
            if (kb > 0.55f) { float s = (kb - 0.55f) / 0.45f; sx = 1 + 0.10f * s; sy = 1 - 0.12f * s; }
        }
        if (EnemyDodged && _hitAt >= 0)
        {
            float k = Phase(t, _hitAt - 0.06f, 0.36f);
            if (k > 0 && k < 1) { float s = MathF.Sin(k * MathF.PI); dx += 44 * s; dy -= 22 * s; rot += 0.18f * s; }
        }
        if (EnemyActs && _enemyStart >= 0 && t >= _enemyStart)
        {
            float et = t - _enemyStart;
            if (_eType == "lunge")
            {
                if (et < 0.12f) { float k = EaseOut(et / 0.12f); dx += 16 * k; rot += 0.08f * k; }
                else if (et < _eHit) { float k = EaseOut((et - 0.12f) / (_eHit - 0.12f)); dx += LerpF(16, -318, k); rot = -0.12f; sx = 1.08f; sy = 0.92f; }
                else if (et < _eHit + 0.14f) { float k = Phase(et, _eHit, 0.14f); dx = -318 + 10 * EaseOut(k); rot = 0.10f * k; }
                else { float k = EaseInOut(Phase(et, _eHit + 0.14f, MathF.Max(0.01f, _eDur - _eHit - 0.14f))); dx = LerpF(-308, 0, k); }
            }
            else if (_eType == "heavy")
            {
                if (et < 0.18f) { float k = EaseOut(et / 0.18f); dx += 20 * k; sy = 1 - 0.1f * k; sx = 1 + 0.1f * k; }
                else if (et < _eHit) { float k = EaseOut((et - 0.18f) / (_eHit - 0.18f)); dx += LerpF(20, -330, k); rot = -0.18f; sx = 1.12f; sy = 0.9f; }
                else if (et < _eHit + 0.16f) { float k = Phase(et, _eHit, 0.16f); dx = -330 + 8 * k; rot = 0.14f * k; }
                else { float k = EaseInOut(Phase(et, _eHit + 0.16f, MathF.Max(0.01f, _eDur - _eHit - 0.16f))); dx = LerpF(-322, 0, k); }
            }
            else if (_eType == "venom")
            {
                if (et < 0.14f) { float k = EaseOut(et / 0.14f); dx += 12 * k; sy = 0.95f; sx = 1.05f; }
                else if (et < _eHit + 0.14f) { float k = Phase(et, 0.14f, 0.26f); dx = 12 * (1 - k); rot = -0.06f; }
            }
            else if (_eType == "breath")
            {
                if (et < 0.20f) { float k = EaseOut(et / 0.20f); dx += 18 * k; rot -= 0.08f * k; sy = 1 + 0.05f * k; }
                else if (et < _eHit + 0.22f) { dx = 18 - 8 * Phase(et, 0.20f, 0.2f); rot = 0.08f; sx = 1.05f; sy = 1.05f; }
                else { float k = EaseOut(Phase(et, _eHit + 0.22f, MathF.Max(0.01f, _eDur - _eHit - 0.22f))); dx = 10 * (1 - k); rot = 0.08f * (1 - k); }
            }
        }
        if (EnemyDead)
        {
            float k = Phase(t, MathF.Max(0, _hitAt) + 0.10f, 0.52f);
            alpha = 1 - k;
            rot += 0.45f * EaseIn(k);
            dy += 16 * EaseIn(k);
            if (k >= 1) vis = false;
        }
        else if (EnemyStunned)
        {
            if (_hitAt >= 0 && t >= _hitAt && t < _hitAt + 0.3f)
            {
                float k = Phase(t, _hitAt, 0.3f);
                sx = 1 - 0.05f * MathF.Sin(k * MathF.PI);
            }
            if (_hitAt >= 0 && t > _hitAt + 0.15f) rot += MathF.Sin(time * 3.2f) * 0.05f;
        }
        if (EnemyEnraged && !EnemyDead) sy *= 1 + MathF.Sin(time * 6) * 0.02f;
        return (dx, dy, rot, sx, sy, alpha, vis);
    }

    /// <summary>Destello del enemigo al recibir el golpe (0..1) para dibujar encima del sprite.</summary>
    public float EnemyFlash(float t)
    {
        float f = 0;
        if (_hitAt >= 0 && !EnemyDodged && t >= _hitAt && t < _hitAt + 0.28f)
        {
            f = 1 - (t - _hitAt) / 0.28f;
            if (Crit) f = Math.Min(1, f * 1.2f);
        }
        if (HitAnim > 0) f = Math.Max(f, Math.Min(1, HitAnim / HitDur));
        return Math.Clamp(f, 0, 1);
    }

    // ── Combate articulado (1.11.0): la misma coreografía por piezas que heroLimbs / enemyLimbs en la web ──

    /// <summary>
    /// Brazos, arma, cabeza y piernas del héroe en el instante t, sumados a su reposo: anticipación (up),
    /// descarga con rebote (hold) y recogida. Giro negativo = el brazo sube por delante, hacia el enemigo.
    /// </summary>
    public Dictionary<string, Limb> GetPlayerLimbs(float t, string cls)
    {
        var rig = SpriteRig.For(cls);
        if (rig == null) return new();
        var parts = rig.Idle((float)GetTime() + 0.6f);
        if (FxDur <= 0 || cls != FxClass) return parts;
        float hitAt = _hitAt;

        if (FxAction == "defend")
        {
            // La guardia se suelta al acabar la ronda
            float k = EaseOut(Phase(t, 0.02f, 0.2f)) * (1 - EaseInOut(Phase(t, FxDur - 0.2f, 0.2f)));
            if (cls == "warrior") { Add(parts, "shield", -0.12f * k, 9 * k, -5 * k); Wield(parts, "armR", "weapon", -0.2f * k, 0.6f * k); Add(parts, "head", 0, k, 2 * k); }
            else if (cls == "rogue") { Wield(parts, "armR", "weapon", 0.8f * k, 2.5f * k); Wield(parts, "armL", "offhand", -0.8f * k, -2.5f * k); Add(parts, "head", 0, 0, 2 * k); }
            else { Wield(parts, "armR", "weapon", -0.7f * k, 0.15f * k); Add(parts, "armL", -0.9f * k); Add(parts, "head", 0.06f * k, 0, k); }
            Add(parts, "legL", 0.18f * k); Add(parts, "legR", -0.18f * k);
        }
        else if (cls == "mage")
        {
            float castAt = FxAction == "skill" ? 0.62f : (FxAction == "heavy" ? 0.34f : 0.22f);
            float s = EaseOutBack(Phase(t, castAt - 0.05f, 0.12f));
            float up = EaseOut(Phase(t, 0, castAt)) * (1 - MathF.Min(1, s)), hold = s * (1 - EaseInOut(Phase(t, hitAt + 0.1f, 0.3f)));
            if (FxAction == "skill")
            {   // canaliza con los dos brazos en alto y descarga el bastón
                Wield(parts, "armR", "weapon", -2.3f * up - 1.1f * hold, -0.25f * up + 0.9f * hold);
                Add(parts, "armL", 2.3f * up + 0.7f * hold);
            }
            else if (FxAction == "heavy")
            {   // voltea el bastón antes de lanzar el orbe
                float spin = EaseInOut(Phase(t, 0.04f, castAt - 0.08f));
                Wield(parts, "armR", "weapon", -1.4f * up - 1.2f * hold, (spin < 1 ? spin * MathF.PI * 2 : 0) + 0.8f * hold);
                Add(parts, "armL", 1.2f * up - 0.9f * hold);
            }
            else
            {   // recoge el bastón y lo lanza apuntando con el orbe
                Wield(parts, "armR", "weapon", -0.9f * up - 1.1f * hold, -0.35f * up + 0.8f * hold);
                Add(parts, "armL", 0.5f * up - hold);
            }
            Add(parts, "head", -0.1f * up + 0.08f * hold, 0, hold - up);
        }
        else
        {
            bool heavy = FxAction == "heavy";
            float s = EaseOutBack(Phase(t, hitAt - 0.07f, 0.1f));
            float up = EaseOut(Phase(t, 0, 0.1f)) * (1 - MathF.Min(1, s)), hold = s * (1 - EaseInOut(Phase(t, hitAt + 0.2f, 0.28f)));
            if (cls == "rogue")
            {   // dos estocadas alternas; aquí siempre acaba delante del enemigo, así que apuñala hacia él
                float hold2 = EaseOutBack(Phase(t, hitAt + 0.02f, 0.08f)) * (1 - EaseInOut(Phase(t, hitAt + 0.2f, 0.28f)));
                Wield(parts, "armR", "weapon", 0.5f * up - 1.45f * hold, -1.5f * hold);
                Wield(parts, "armL", "offhand", 0.7f * up - 1.3f * hold2, -1.5f * hold2);
            }
            else if (FxAction == "skill")
            {   // embestida con la espada en ristre y el escudo por delante
                Wield(parts, "armR", "weapon", -0.3f * up - 1.3f * hold, 0.9f * up + 1.57f * hold);
                Add(parts, "shield", 0, 4 * (up + hold), -3 * (up + hold));
            }
            else
            {   // tajo desde encima de la cabeza
                Wield(parts, "armR", "weapon", -(heavy ? 3.0f : 2.6f) * up - 0.8f * hold, -(heavy ? 1.1f : 0.7f) * up + (heavy ? 1.7f : 1.9f) * hold);
                Add(parts, "shield", 0.3f * hold, 2 * up - 3 * hold, hold - 2 * up);
            }
            Add(parts, "head", 0, 2 * hold - up, hold);
            // Salto del golpe pesado del guerrero: rodillas recogidas en el aire; al descargar, zancada a fondo
            float air = heavy && cls == "warrior" ? Phase(t, 0.10f, 0.08f) * (1 - Phase(t, hitAt - 0.04f, 0.06f)) : 0;
            Add(parts, "legL", 0.45f * hold + 0.5f * air, 0, -3 * air);
            Add(parts, "legR", -0.4f * hold - 0.35f * air, 0, -2 * air);
        }

        // El golpe recibido le echa atrás la cabeza y le abre los brazos (menos si se cubría)
        float hurt = _hitPlayerAt >= 0 && !PlayerDodged && t >= _hitPlayerAt
            ? (1 - EaseOut(Phase(t, _hitPlayerAt, 0.42f))) * (Defending ? 0.45f : 1) : 0;
        if (hurt > 0)
        {
            Add(parts, "head", -0.22f * hurt, -2 * hurt);
            Add(parts, "armR", -0.5f * hurt);
            Add(parts, cls == "warrior" ? "shield" : "armL", 0.4f * hurt, -2 * hurt);
            Add(parts, "legL", 0.25f * hurt);
        }
        return parts;
    }

    /// <summary>
    /// Piezas del enemigo durante la ronda, sumadas a su reposo: carga (up), golpe con rebote (hold), encajar (hurt),
    /// aturdimiento (daze) y muerte (limp). Mira a la izquierda: giro negativo = el arma barre hacia el héroe.
    /// </summary>
    public Dictionary<string, Limb> GetEnemyLimbs(float t, string kind)
    {
        var rig = SpriteRig.For(kind);
        if (rig == null) return new();
        float time = (float)GetTime();
        var parts = rig.Idle(time + 1.9f);
        if (FxDur <= 0) return parts;
        bool breath = _eType == "breath";
        bool hit = _hitAt >= 0 && t >= _hitAt && !EnemyDodged;
        float hurt = hit ? (1 - EaseOut(Phase(t, _hitAt, 0.4f))) * (Crit ? 1.35f : 1) : 0;
        float daze = hit && EnemyStunned && !EnemyDead ? MathF.Sin(time * 6) : 0;
        float limp = EnemyDead ? EaseInOut(Phase(t, MathF.Max(0, _hitAt) + 0.10f, 0.36f)) : 0;
        float w = 0, s = 0, r = 0;
        if (EnemyActs && _enemyStart >= 0 && t >= _enemyStart)
        {
            float et = t - _enemyStart;
            w = EaseOut(Phase(et, 0, breath ? 0.2f : 0.14f));
            s = EaseOutBack(Phase(et, breath ? 0.22f : _eHit - 0.07f, 0.1f));
            r = EaseInOut(Phase(et, _eHit + (breath ? 0.22f : 0.16f), 0.2f));
        }
        float up = w * (1 - MathF.Min(1, s)), hold = s * (1 - r);
        if (kind == "rat")
        {   // se encabrita y muerde
            Add(parts, "head", 0.2f * up - 0.2f * hold + 0.2f * hurt + 0.12f * daze - 0.25f * limp, 2 * hurt - 3 * hold, 2 * hold - up);
            Add(parts, "tail", 0.8f * hurt + 0.9f * limp - 0.6f * (up + hold));
        }
        else if (kind == "goblin")
        {   // alza la daga y la clava de arriba abajo
            Add(parts, "weapon", 0.6f * up - 1.9f * hold + 0.8f * hurt + 1.2f * limp, -3 * hold, 6 * limp - 2 * up);
            Add(parts, "armL", 1.1f * up - 0.5f * hold + hurt - 0.6f * limp);
            Add(parts, "head", 0.12f * up + 0.3f * hurt + 0.2f * daze - 0.3f * limp, 2 * hurt - 2 * hold, hold + 2 * limp);
        }
        else if (kind == "dragon")
        {   // alas arriba al cargar, barrido al golpear o soplar, caídas al morir
            float spread = 0.5f * up - 0.7f * hold + 0.5f * hurt - 0.9f * limp;
            Add(parts, "wingL", spread); Add(parts, "wingR", -spread);
            Add(parts, "head", 0.18f * up - 0.15f * hold + 0.25f * hurt + 0.2f * daze, up - 3 * hold + 2 * hurt, 2 * hold - 2 * up + 3 * limp);
            Add(parts, "tail", 0.5f * (up + hold) - 0.6f * hurt + 0.8f * limp);
        }
        else
        {   // esqueleto y orco: tajo por encima de la cabeza; el brazo da la vuelta entera
            Wield(parts, "armR", "weapon", (r >= 1 ? 0 : -2.6f * w - 1.7f * s - 1.98f * r) - 0.6f * hurt - 1.4f * limp, 0.5f * up - 1.5f * hold + 1.5f * limp);
            Add(parts, "armL", up - 0.4f * hold + 0.9f * hurt + 1.6f * limp, -4 * limp, 6 * limp);
            Add(parts, "head", 0.25f * hurt + 0.25f * daze + 0.9f * limp, 2 * hurt - 2 * hold - 6 * limp, hold + 8 * limp - 5 * MathF.Sin(limp * MathF.PI));
            Add(parts, "jaw", 0, 0, 2 * MathF.Max(hurt, MathF.Max(up, limp)));
            // Al morir se desarma: cada hueso cae por su lado
            Add(parts, "weapon", 0, 4 * limp, 5 * limp); Add(parts, "legL", 0.9f * limp); Add(parts, "legR", -0.9f * limp);
        }
        if (EnemyEnraged && !EnemyDead) Add(parts, rig.Part("armL") != null ? "armL" : "head", MathF.Sin(time * 23) * 0.07f);   // tiembla de furia
        return parts;
    }

    private static void Glow(float cx, float cy, float r, Color c, float alpha)
    {
        if (r <= 0 || alpha <= 0) return;
        for (int i = 3; i >= 1; i--)
        {
            float rr = r * (i / 3f);
            float aa = alpha * (i == 3 ? 0.16f : i == 2 ? 0.26f : 0.42f);
            DrawCircle((int)cx, (int)cy, rr, C(c.R, c.G, c.B, A(aa)));
        }
    }

    private static void Line(float x1, float y1, float x2, float y2, float thick, Color c)
        => DrawLineEx(new Vector2(x1, y1), new Vector2(x2, y2), thick, c);

    private static void Arc(float cx, float cy, float rad, float a0, float a1, float thick, Color c)
    {
        if (a1 <= a0) return;
        int steps = Math.Max(3, (int)(MathF.Abs(a1 - a0) * 10));
        var prev = new Vector2(cx + MathF.Cos(a0) * rad, cy + MathF.Sin(a0) * rad);
        for (int i = 1; i <= steps; i++)
        {
            float a = a0 + (a1 - a0) * i / steps;
            var cur = new Vector2(cx + MathF.Cos(a) * rad, cy + MathF.Sin(a) * rad);
            DrawLineEx(prev, cur, thick, c);
            prev = cur;
        }
    }

    private static void EllipseRing(float cx, float cy, float rx, float ry, float thick, Color c)
    {
        const int seg = 26;
        var prev = new Vector2(cx + rx, cy);
        for (int i = 1; i <= seg; i++)
        {
            float a = i / (float)seg * MathF.PI * 2;
            var cur = new Vector2(cx + MathF.Cos(a) * rx, cy + MathF.Sin(a) * ry);
            DrawLineEx(prev, cur, thick, c);
            prev = cur;
        }
    }

    private static void SlashArc(float cx, float cy, float rad, float a0, float a1, float width, float k, Color col, float alpha)
    {
        if (k <= 0 || k >= 1 || alpha <= 0 || width <= 0) return;
        float head = a0 + (a1 - a0) * EaseOut(k);
        float tail = a0 + (a1 - a0) * MathF.Max(0, EaseOut(k) - 0.78f);
        if (head - tail < 0.03f) return;
        Arc(cx, cy, rad, tail, head, width * 2.2f, C(col.R, col.G, col.B, A(60 * alpha)));
        Arc(cx, cy, rad, tail, head, width, C(col.R, col.G, col.B, A(235 * alpha)));
        Arc(cx, cy, rad - width * 0.15f, tail + 0.03f, MathF.Max(tail + 0.04f, head - 0.02f), MathF.Max(1.2f, width * 0.32f), C(255, 255, 255, A(230 * alpha)));
        for (int i = 0; i < 8; i++)
        {
            float ang = LerpF(tail, head, i / 7f);
            float rr = rad + (i % 2 == 0 ? width * 0.8f : -width * 0.55f) + (i * 7 % 5);
            int sz = i % 3 == 0 ? 3 : 2;
            DrawRectangle((int)(cx + MathF.Cos(ang) * rr) - sz / 2, (int)(cy + MathF.Sin(ang) * rr) - sz / 2, sz, sz, C(255, 244, 210, A(215 * alpha)));
        }
    }

    private static void ImpactBurst(float cx, float cy, float k, Color col, bool crit)
    {
        if (k <= 0 || k >= 1) return;
        float e = EaseOut(k);
        float fade = 1 - k;
        int n = crit ? 12 : 8;
        float baseR = crit ? 62 : 42;
        float len = baseR * (0.4f + e * 0.9f);
        Glow(cx, cy, (crit ? 74 : 48) * (0.6f + e * 0.5f), col, 150 * fade);
        Glow(cx, cy, crit ? 30 : 18, C(255, 255, 255), 200 * fade * fade);
        for (int i = 0; i < n; i++)
        {
            float ang = i / (float)n * MathF.PI * 2 + (i % 2) * 0.18f;
            float inner = 6 + e * 10;
            float outer = len * (0.72f + ((i * 37) % 10) / 22f);
            float w = crit ? 3.6f : 2.4f;
            float x1 = cx + MathF.Cos(ang) * inner, y1 = cy + MathF.Sin(ang) * inner;
            float x2 = cx + MathF.Cos(ang) * outer, y2 = cy + MathF.Sin(ang) * outer;
            float nx = -MathF.Sin(ang) * w, ny = MathF.Cos(ang) * w;
            DrawTriangle(new Vector2(x1 + nx, y1 + ny), new Vector2(x2, y2), new Vector2(x1 - nx, y1 - ny), C(255, 250, 220, A(230 * fade)));
        }
        EllipseRing(cx, cy, 10 + e * baseR, 10 + e * baseR, crit ? 3f : 2f, C(255, 245, 210, A(200 * fade)));
    }

    private static void RingFx(float cx, float cy, float rx, float ry, float k, Color col, float alpha)
    {
        if (k <= 0 || k >= 1 || alpha <= 0) return;
        float e = EaseOut(k);
        float fade = (1 - k) * alpha;
        EllipseRing(cx, cy, rx * (0.25f + e * 0.9f), ry * (0.25f + e * 0.9f), 4 * (1 - k) + 1, C(col.R, col.G, col.B, A(190 * fade)));
        EllipseRing(cx, cy, rx * (0.25f + e * 0.75f), ry * (0.25f + e * 0.75f), 1.5f, C(255, 255, 255, A(140 * fade)));
    }

    private static void MagicCircleAt(float cx, float cy, float rx, float k, float alpha, float spin, Color main, Color light)
    {
        if (k <= 0 || alpha <= 0) return;
        float e = EaseOut(k);
        float ry = rx * 0.34f;
        DrawEllipse((int)cx, (int)cy, (int)(rx * 1.1f * e), (int)(ry * 1.1f * e), C(main.R, main.G, main.B, A(26 * alpha)));
        EllipseRing(cx, cy, rx * e, ry * e, 2.5f, C(main.R, main.G, main.B, A(215 * alpha * e)));
        EllipseRing(cx, cy, rx * 0.72f * e, ry * 0.72f * e, 1.5f, C(light.R, light.G, light.B, A(180 * alpha * e)));
        EllipseRing(cx, cy, rx * 0.42f * e, ry * 0.42f * e, 1.2f, C(light.R, light.G, light.B, A(140 * alpha * e)));
        for (int i = 0; i < 10; i++)
        {
            float ang = spin + i * (MathF.PI * 2 / 10);
            float gx = cx + MathF.Cos(ang) * rx * 0.86f * e;
            float gy = cy + MathF.Sin(ang) * ry * 0.86f * e;
            int s = i % 2 == 0 ? 3 : 2;
            DrawRectangle((int)gx - s / 2, (int)gy - s / 2, s, s, C(light.R, light.G, 255, A(215 * alpha * e)));
        }
        for (int i = 0; i < 5; i++)
        {
            float a1 = spin * 0.7f + i * 2.513f;
            float a2 = spin * 0.7f + ((i + 2) % 5) * 2.513f;
            Line(cx + MathF.Cos(a1) * rx * 0.42f * e, cy + MathF.Sin(a1) * ry * 0.42f * e,
                 cx + MathF.Cos(a2) * rx * 0.42f * e, cy + MathF.Sin(a2) * ry * 0.42f * e,
                 1f, C(main.R, main.G, main.B, A(140 * alpha * e)));
        }
    }

    private static void Orb(float cx, float cy, float r, Color main, Color light, float alpha, float time)
    {
        if (r <= 0 || alpha <= 0) return;
        Glow(cx, cy, r * 2.5f, main, 110 * alpha);
        DrawCircle((int)cx, (int)cy, r, C(main.R, main.G, main.B, A(235 * alpha)));
        DrawCircle((int)(cx - r * 0.1f), (int)(cy - r * 0.1f), r * 0.66f, C(light.R, light.G, light.B, A(245 * alpha)));
        DrawCircle((int)(cx - r * 0.28f), (int)(cy - r * 0.3f), MathF.Max(1, r * 0.3f), C(255, 255, 255, A(240 * alpha)));
        for (int i = 0; i < 6; i++)
        {
            float a = time * 4 + i * 1.047f;
            float rr = r * (1.35f + (i % 2) * 0.25f);
            DrawRectangle((int)(cx + MathF.Cos(a) * rr), (int)(cy + MathF.Sin(a) * rr * 0.85f), 2, 2, C(light.R, light.G, light.B, A(230 * alpha)));
        }
    }

    private static void Beam(float x1, float y1, float x2, float y2, float width, Color main, Color light, float alpha)
    {
        if (alpha <= 0 || width <= 0) return;
        Line(x1, y1, x2, y2, width * 1.8f, C(main.R, main.G, main.B, A(90 * alpha)));
        Line(x1, y1, x2, y2, width, C(main.R, main.G, main.B, A(215 * alpha)));
        Line(x1, y1, x2, y2, MathF.Max(1.5f, width * 0.38f), C(light.R, light.G, light.B, A(245 * alpha)));
    }

    private static void CrackFx(float cx, float cy, float k, Color col, float alpha)
    {
        if (k <= 0 || alpha <= 0) return;
        float e = EaseOut(k);
        float[] dirs = { -2.75f, -2.2f, -1.55f, -0.85f, -0.3f, 0.35f, 0.95f, 1.45f, 2.0f, 2.6f };
        for (int i = 0; i < dirs.Length; i++)
        {
            float ang = dirs[i];
            float maxLen = (54 + (i * 23) % 34) * e;
            float dx = MathF.Cos(ang), dy = MathF.Sin(ang) * 0.42f;
            float px = cx, py = cy;
            const int segs = 4;
            for (int s = 1; s <= segs; s++)
            {
                float f1 = s / (float)segs;
                float zig = ((i + s) % 2 == 0 ? 1 : -1) * (3 + s);
                float nx = cx + dx * maxLen * f1 + (-dy) * zig * 0.6f;
                float ny = cy + dy * maxLen * f1 + dx * zig * 0.22f;
                Line(px, py, nx, ny, MathF.Max(1, 4.2f - s * 0.75f), C(12, 10, 16, A(230 * alpha)));
                Line(px, py, nx, ny, 1.2f, C(col.R, col.G, col.B, A(190 * alpha)));
                if (s == segs) DrawRectangle((int)nx - 1, (int)ny - 1, 3, 2, C(col.R, col.G, col.B, A(220 * alpha)));
                px = nx; py = ny;
            }
        }
    }

    private static void StarFx(float cx, float cy, float size, Color col, float alpha, float rot)
    {
        if (size <= 0 || alpha <= 0) return;
        var pts = new Vector2[4];
        for (int i = 0; i < 4; i++)
        {
            float a = rot + i * MathF.PI / 2;
            pts[i] = new Vector2(cx + MathF.Cos(a) * size, cy + MathF.Sin(a) * size);
        }
        var c = C(col.R, col.G, col.B, A(235 * alpha));
        DrawTriangle(pts[0], pts[1], pts[2], c);
        DrawTriangle(pts[0], pts[2], pts[3], c);
        DrawCircle((int)cx, (int)cy, MathF.Max(1.5f, size * 0.26f), C(255, 255, 255, A(240 * alpha)));
    }

    private static void StunStars(float cx, float cy, float time, float alpha)
    {
        if (alpha <= 0) return;
        for (int i = 0; i < 3; i++)
        {
            float a = time * 3 + i * 2.094f;
            float sx = cx + MathF.Cos(a) * 34;
            float sy = cy + MathF.Sin(a) * 10;
            StarFx(sx, sy, 8 + MathF.Sin(a * 2) * 1.8f, C(255, 232, 120), alpha * (0.65f + 0.35f * MathF.Sin(a + 1)), -a * 0.5f);
        }
    }

    private static void SmokePuff(float cx, float cy, float k, Color col, float alpha)
    {
        if (k <= 0 || k >= 1 || alpha <= 0) return;
        float e = EaseOut(k);
        float fade = (1 - k) * alpha;
        for (int i = 0; i < 9; i++)
        {
            float ang = i * 0.7f + 0.3f;
            float dist = 6 + e * (16 + (i % 4) * 8);
            float x = cx + MathF.Cos(ang) * dist;
            float y = cy + MathF.Sin(ang) * dist * 0.6f - e * 8;
            float r = 5 + ((i * 7) % 5) * 1.6f;
            DrawCircle((int)x, (int)y, r, C(col.R, col.G, col.B, A(125 * fade)));
            DrawRectangle((int)(x - r * 0.4f), (int)(y - r * 0.4f), 3, 3, C(Math.Min(255, col.R + 30), Math.Min(255, col.G + 30), Math.Min(255, col.B + 30), A(140 * fade)));
        }
    }

    private static void BubbleFx(float cx, float cy, float rx, float ry, Color col, float alpha, float time)
    {
        if (alpha <= 0) return;
        DrawEllipse((int)cx, (int)cy, (int)rx, (int)ry, C(col.R, col.G, col.B, A(34 * alpha)));
        EllipseRing(cx, cy, rx, ry, 2.5f, C(col.R, col.G, col.B, A(215 * alpha)));
        EllipseRing(cx, cy, rx * 0.9f, ry * 0.9f, 1f, C(255, 255, 255, A(150 * alpha)));
        for (int i = 0; i < 6; i++)
        {
            float a = time * 0.4f + i * MathF.PI / 3;
            float hx = cx + MathF.Cos(a) * rx * 0.78f;
            float hy = cy + MathF.Sin(a) * ry * 0.78f;
            DrawCircle((int)hx, (int)hy, 4, C(220, 245, 255, A(110 * alpha)));
        }
    }

    private static void DashStreaks(float x0, float x1, float yCenter, Color col, float alpha)
    {
        if (alpha <= 0 || MathF.Abs(x1 - x0) < 4) return;
        int dir = x1 >= x0 ? 1 : -1;
        for (int i = 0; i < 7; i++)
        {
            float yy = yCenter - 46 + i * 14 + MathF.Sin(i * 2.3f) * 4;
            float len = (20 + (i * 37) % 46) * MathF.Min(1, MathF.Abs(x1 - x0) / 160f);
            float sx = dir > 0 ? x1 - len : x1;
            DrawRectangle((int)sx, (int)yy, (int)len, i % 2 == 0 ? 2 : 1, C(col.R, col.G, col.B, A(255 * alpha * (0.35f + (i % 3) * 0.2f))));
        }
    }

    /// <summary>Efectos bajo los personajes: círculos mágicos, grietas y ondas de choque.</summary>
    public void DrawCombatGround(int px, int py, int ex, int ey, int size, float t)
    {
        if (FxDur <= 0) return;
        float floorY = py + size - 6;
        Color wLight = C(255, 224, 170);
        Color mMain = C(110, 132, 236), mLight = C(206, 224, 255);
        Color rLight = C(206, 255, 192);

        if (FxClass == "mage" && FxAction != "defend")
        {
            float castAt = FxAction == "skill" ? 0.62f : (FxAction == "heavy" ? 0.34f : 0.22f);
            float grow = Phase(t, 0, FxAction == "skill" ? 0.30f : 0.24f);
            float fade = 1 - Phase(t, castAt, 0.28f);
            if (grow > 0 && fade > 0) MagicCircleAt(px, floorY, 64, grow, fade, t * 80f, mMain, mLight);
            if (FxAction == "skill")
            {
                float k = Phase(t, 0.20f, 0.30f);
                float fadeE = 1 - Phase(t, 0.90f, 0.22f);
                if (k > 0 && fadeE > 0) MagicCircleAt(ex, floorY, 60, k, fadeE, -t * 90f, mMain, mLight);
            }
        }
        if (FxClass == "warrior" && FxAction == "heavy" && _hitAt >= 0 && t >= _hitAt)
        {
            float slamX = px + DashX;
            float fade = 1 - Phase(t, _hitAt + 0.55f, 0.5f);
            if (fade > 0) CrackFx(slamX, floorY, Phase(t, _hitAt, 0.30f), wLight, fade);
            RingFx(slamX, floorY, 120, 24, Phase(t, _hitAt, 0.5f), wLight, 1);
            RingFx(ex - 40, floorY, 76, 16, Phase(t, _hitAt, 0.45f), C(255, 220, 160), 0.8f);
        }
        if (FxClass == "warrior" && FxAction == "skill" && _hitAt >= 0 && t >= _hitAt)
            RingFx(ex - 26, floorY, 92, 20, Phase(t, _hitAt, 0.42f), wLight, 0.9f);
        if (FxClass == "mage" && FxAction == "skill" && _hitAt >= 0 && t >= _hitAt)
        {
            RingFx(ex, floorY, 128, 28, Phase(t, _hitAt, 0.5f), mLight, 1);
            RingFx(ex, floorY, 86, 20, Phase(t, _hitAt + 0.04f, 0.44f), C(255, 255, 255), 0.8f);
        }
        if (FxClass == "rogue" && _hitAt >= 0 && t >= _hitAt)
            RingFx(ex - 10, floorY, 58, 14, Phase(t, _hitAt, 0.36f), rLight, 0.7f);
    }

    /// <summary>Efectos delanteros: tajos, orbes, haces, impactos, ataques enemigos y escudos.</summary>
    public void DrawCombatFront(int px, int py, int ex, int ey, int size, float t)
    {
        if (FxDur <= 0) return;
        float pcy = py + size * 0.5f, ecy = ey + size * 0.5f;
        float floorY = py + size - 6;
        float hitAt = _hitAt;
        float time = (float)GetTime();
        Color wMain = C(214, 122, 78), wLight = C(255, 224, 170);
        Color mMain = C(110, 132, 236), mLight = C(206, 224, 255);
        Color rMain = C(92, 196, 104), rLight = C(206, 255, 192);

        // Escudo del jugador
        if (Defending && FxAction == "defend")
        {
            float k = Phase(t, 0.02f, 0.2f);
            float alpha = Clamp01(EaseOutBack(k)) * (1 - Phase(t, FxDur - 0.26f, 0.24f));
            if (alpha > 0.01f)
            {
                float rip = _hitPlayerAt >= 0 ? Phase(t, _hitPlayerAt, 0.32f) : 0;
                float ripple = (rip > 0 && rip < 1) ? MathF.Sin(rip * MathF.PI) : 0;
                BubbleFx(px, pcy + 10, 58 + ripple * 6, 66 + ripple * 6, C(120, 205, 255), alpha, time);
                if (ripple > 0.02f)
                {
                    RingFx(px + 26, pcy + 10, 36, 42, rip, C(180, 235, 255), ripple);
                    Glow(px + 28, pcy + 10, 36, C(200, 240, 255), 120 * ripple);
                }
            }
        }

        // Burbuja de escudo del enemigo
        if (ShieldActive && !(IgnoredShield && t > hitAt) && !(EnemyDead && t > hitAt + 0.2f))
            BubbleFx(ex, ecy, 62, 66, C(120, 205, 255), 0.55f, time);

        if (FxAction != "defend")
        {
            if (FxClass == "warrior")
            {
                if (FxAction == "attack")
                {
                    float dk = Phase(t, 0.08f, 0.16f);
                    float fadeD = 1 - Phase(t, hitAt + 0.02f, 0.2f);
                    if (dk > 0 && fadeD > 0) DashStreaks(px + 20, px + DashX * EaseOut(dk), pcy + 40, wLight, 0.7f * fadeD);
                    SlashArc(ex, ecy, 70, -2.5f, 0.6f, 16 + (Crit ? 4 : 0), Phase(t, hitAt - 0.07f, 0.26f), wMain, 1);
                    SlashArc(ex - 8, ecy + 8, 52, -2.2f, 0.9f, 8, Phase(t, hitAt + 0.01f, 0.24f), wLight, 0.85f);
                    ImpactBurst(ex, ecy, Phase(t, hitAt - 0.05f, 0.42f) * 1.2f, wMain, Crit);
                }
                else if (FxAction == "heavy")
                {
                    float jk = Phase(t, 0.10f, 0.10f);
                    if (jk > 0 && jk < 1) { DrawCircle(px - 14, (int)floorY, 12 * jk, C(170, 150, 128, A(120 * (1 - jk)))); DrawCircle(px + 16, (int)floorY, 14 * jk, C(150, 136, 120, A(110 * (1 - jk)))); }
                    SlashArc(ex - 6, ecy - 8, 84, -2.9f, 0.2f, 18, Phase(t, hitAt - 0.12f, 0.18f), wLight, 1);
                    ImpactBurst(ex, ecy + 24, Phase(t, hitAt - 0.04f, 0.46f) * 1.15f, wMain, true);
                }
                else
                {
                    float dk = Phase(t, 0.06f, 0.18f);
                    float fadeD = 1 - Phase(t, hitAt + 0.04f, 0.22f);
                    if (dk > 0 && fadeD > 0)
                    {
                        float dxHead = px + DashX * EaseOut(dk);
                        DashStreaks(px + 10, dxHead, pcy + 40, wLight, fadeD);
                        Glow(dxHead + 46, pcy, 44, C(255, 120, 60), 120 * fadeD);
                        Arc(dxHead + 28, pcy, 34, -1.1f, 1.1f, 6, C(wLight.R, wLight.G, wLight.B, A(230 * fadeD)));
                        Arc(dxHead + 22, pcy, 30, -0.9f, 0.9f, 2, C(255, 255, 255, A(200 * fadeD)));
                    }
                    ImpactBurst(ex, ecy, Phase(t, hitAt - 0.05f, 0.44f) * 1.2f, wMain, Crit);
                    SlashArc(ex - 4, ecy, 62, -2.3f, 0.8f, 14, Phase(t, hitAt - 0.06f, 0.30f), wMain, 1);
                }
            }
            else if (FxClass == "mage")
            {
                float castAt = FxAction == "skill" ? 0.62f : (FxAction == "heavy" ? 0.34f : 0.22f);
                float chargeK = Phase(t, 0, castAt);
                float hx = px + 48, hy = pcy - 4;
                if (chargeK > 0 && chargeK < 1)
                {
                    float rMax = FxAction == "heavy" ? 13 : (FxAction == "attack" ? 9 : 7);
                    Orb(hx, hy, rMax * (0.3f + EaseOut(chargeK) * 0.7f), mMain, mLight, 1, time);
                    if (FxAction == "heavy")
                    {
                        for (int i = 0; i < 2; i++)
                        {
                            float a = time * 4.5f + i * MathF.PI;
                            Orb(hx + MathF.Cos(a) * 28, hy + MathF.Sin(a) * 17, 4, mMain, mLight, 0.9f, time + i);
                        }
                    }
                }
                if (FxAction == "skill")
                {
                    float conv = Phase(t, 0.46f, 0.16f);
                    for (int i = 0; i < 3; i++)
                    {
                        float a = time * 3.6f + i * 2.094f;
                        float ox = LerpF(px + MathF.Cos(a) * 44, px + 50, EaseIn(conv));
                        float oy = LerpF(pcy + MathF.Sin(a) * 22, hy, EaseIn(conv));
                        float vis = Phase(t, 0.26f, 0.12f) * (1 - Phase(t, 0.62f, 0.06f));
                        if (vis > 0) Orb(ox, oy, 8, mMain, mLight, vis, time + i);
                    }
                    if (t >= 0.60f && t <= 0.94f)
                    {
                        float bk = Phase(t, 0.60f, 0.07f);
                        float fade = 1 - Phase(t, 0.86f, 0.08f);
                        float w = (12 + MathF.Sin(time * 42) * 4) * (0.35f + EaseOut(bk) * 0.65f) * fade;
                        float x0 = px + 50, y0 = hy, x1 = ex - 8, y1 = ecy - 4;
                        Beam(x0, y0, x1, y1, w, mMain, mLight, fade);
                        for (int i = 0; i < 5; i++)
                        {
                            float off = MathF.Sin(time * 30 + i * 1.7f) * (10 + i * 2);
                            Beam(x0, y0 + off * 0.4f, x1, y1 + off, MathF.Max(1, w * 0.18f), mLight, C(255, 255, 255), 0.5f * fade);
                        }
                        Glow(x0, y0, 34 + w, C(120, 160, 255), 180 * fade);
                        Glow(x1, y1, 46 + w, C(120, 160, 255), 165 * fade);
                    }
                    ImpactBurst(ex - 8, ecy - 4, Phase(t, hitAt - 0.05f, 0.46f) * 1.2f, mMain, true);
                }
                else
                {
                    float travel = MathF.Max(0.06f, hitAt - castAt);
                    if (t >= castAt && t <= hitAt + 0.02f)
                    {
                        float u = Clamp01((t - castAt) / travel);
                        float r = FxAction == "heavy" ? 17 : 12;
                        Vector2 PosAt(float uu)
                        {
                            float e = uu * 0.45f + EaseIn(uu) * 0.55f;
                            return new Vector2(LerpF(px + 50, ex - 14, e), LerpF(hy, ecy - 4, e) - MathF.Sin(uu * MathF.PI) * (FxAction == "heavy" ? 22 : 12));
                        }
                        for (int j = 4; j >= 1; j--)
                        {
                            var pj = PosAt(Clamp01(u - j * 0.05f));
                            Glow(pj.X, pj.Y, r * (1.7f - j * 0.28f), mMain, 90 * (1 - j * 0.18f));
                            DrawCircle((int)pj.X, (int)pj.Y, r * (1 - j * 0.18f), C(mMain.R, mMain.G, mMain.B, A(130 * (1 - j * 0.2f))));
                        }
                        var cur = PosAt(u);
                        Orb(cur.X, cur.Y, r * (0.9f + 0.1f * MathF.Sin(time * 22)), mMain, mLight, 1, time);
                    }
                    if (t > hitAt && t < hitAt + 0.45f)
                        ImpactBurst(ex - 10, ecy - 4, Phase(t, hitAt - 0.05f, 0.44f) * (FxAction == "heavy" ? 1.35f : 1.1f), mMain, Crit || FxAction == "heavy");
                    if (FxAction == "heavy" && t >= hitAt && t < hitAt + 0.5f)
                        RingFx(ex - 6, ecy - 4, 92, 80, Phase(t, hitAt, 0.46f), mLight, 1);
                }
            }
            else // rogue
            {
                if (FxAction == "attack")
                {
                    float dk = Phase(t, 0.04f, 0.12f);
                    float fadeD = 1 - Phase(t, hitAt + 0.05f, 0.18f);
                    if (dk > 0 && fadeD > 0) DashStreaks(px + 16, px + DashX * EaseOut(dk), pcy + 46, rLight, 0.6f * fadeD);
                    SlashArc(ex, ecy, 72, -2.45f, 0.55f, 12, Phase(t, hitAt - 0.05f, 0.2f), rMain, 1);
                    SlashArc(ex, ecy, 64, 0.62f, 3.62f, 12, Phase(t, hitAt + 0.01f, 0.2f), rLight, 1);
                    ImpactBurst(ex - 4, ecy, Phase(t, hitAt - 0.05f, 0.36f), rMain, Crit);
                }
                else if (FxAction == "heavy")
                {
                    SmokePuff(px + 8, pcy + 40, Phase(t, 0, 0.16f), C(120, 132, 124), 0.9f);
                    SmokePuff(ex + 90, pcy + 30, Phase(t, 0.08f, 0.12f), C(130, 150, 132), 0.8f);
                    float dk = Phase(t, 0.10f, 0.10f);
                    float fadeD = 1 - Phase(t, hitAt + 0.06f, 0.2f);
                    if (dk > 0 && fadeD > 0) DashStreaks(ex + 90, ex + 90 - 220 * EaseOut(dk), ecy + 10, rLight, 0.7f * fadeD);
                    SlashArc(ex, ecy, 76, -2.45f, 0.55f, 14, Phase(t, hitAt - 0.06f, 0.2f), rMain, 1);
                    SlashArc(ex, ecy, 68, 0.62f, 3.62f, 14, Phase(t, hitAt, 0.2f), rLight, 1);
                    SlashArc(ex, ecy + 18, 64, 0.25f, 2.95f, 10, Phase(t, hitAt + 0.07f, 0.2f), rLight, 0.9f);
                    ImpactBurst(ex - 4, ecy, Phase(t, hitAt - 0.05f, 0.4f) * 1.15f, rMain, true);
                }
                else
                {
                    SmokePuff(px + 8, pcy + 40, Phase(t, 0, 0.18f), C(120, 132, 124), 1);
                    SmokePuff(ex + 94, pcy + 28, Phase(t, 0.10f, 0.16f), C(130, 156, 134), 0.9f);
                    SmokePuff(ex + 90, pcy + 28, Phase(t, 0.40f, 0.18f), C(130, 156, 134), 0.8f);
                    SmokePuff(px + 8, pcy + 40, Phase(t, 0.56f, 0.14f), C(120, 132, 124), 0.7f);
                    float dk = Phase(t, 0.12f, 0.14f);
                    float fadeD = 1 - Phase(t, hitAt + 0.08f, 0.24f);
                    if (dk > 0 && fadeD > 0) DashStreaks(ex + 90, ex + 90 - 160 * EaseOut(dk), ecy + 8, rLight, 0.8f * fadeD);
                    float sk = Phase(t, hitAt - 0.04f, 0.18f);
                    if (sk > 0 && sk < 1) Line(ex + 10, ecy, ex - 54, ecy + 6, 10 * (1 - sk * sk) + 1, C(rLight.R, rLight.G, rLight.B, 230));
                    SlashArc(ex - 6, ecy, 66, -2.45f, 0.55f, 11, Phase(t, hitAt - 0.06f, 0.18f), rMain, 1);
                    SlashArc(ex - 6, ecy, 58, 0.62f, 3.62f, 11, Phase(t, hitAt - 0.01f, 0.18f), rLight, 0.95f);
                    ImpactBurst(ex + 6, ecy, Phase(t, hitAt - 0.05f, 0.42f) * 1.25f, rMain, true);
                }
            }
        }

        // Enemigo: aturdimiento, escudo roto, muerte y ataque
        if (EnemyStunned && (hitAt < 0 || t >= hitAt - 0.02f))
        {
            float k = hitAt >= 0 ? Phase(t, hitAt, 0.2f) : 1;
            if (k > 0.2f) StunStars(ex, ey + 2, time, Clamp01(k * 1.4f));
        }
        if (IgnoredShield && hitAt >= 0 && t >= hitAt)
            RingFx(ex, ecy, 66, 70, Phase(t, hitAt, 0.4f), C(170, 235, 255), 0.9f);
        if (EnemyDead && hitAt >= 0 && t >= hitAt)
        {
            float k = Phase(t, hitAt + 0.1f, 0.72f);
            if (k > 0 && k < 1)
            {
                float e = EaseOut(k);
                for (int i = 0; i < 8; i++)
                {
                    float off = (i - 3.5f) * 11 * e;
                    float r = 5 + e * (7 + (i % 3) * 3);
                    DrawCircle((int)(ex + off + MathF.Sin(i * 2.1f) * 6), (int)(floorY - r * 0.4f), r, C(150, 136, 120, A(115 * (1 - k))));
                }
                for (int i = 0; i < 12; i++)
                {
                    float u = Clamp01(k * 1.4f - i * 0.03f);
                    if (u <= 0) continue;
                    float ax = ex - 36 + ((i * 37) % 72);
                    float ay = ecy + 30 - u * 130 - (i % 4) * 8;
                    DrawRectangle((int)(ax + MathF.Sin(u * 6 + i) * 8), (int)ay, 3, 3, C(255, 190 - (i % 3) * 50, 110, A(205 * (1 - u))));
                }
            }
        }
        if (EnemyActs && _enemyStart >= 0 && t >= _enemyStart)
        {
            float et = t - _enemyStart;
            if (_eType == "lunge" || _eType == "heavy")
            {
                bool heavy = _eType == "heavy";
                Color col = heavy ? C(255, 120, 70) : C(255, 200, 160);
                float k = Phase(et, _eHit - 0.06f, 0.24f);
                if (k > 0 && k < 1)
                {
                    float w = heavy ? 20 : 13;
                    SlashArc(px + 24, pcy, 58, -2.4f, 0.6f, w, Clamp01(k * 1.6f), col, 1 - k * k);
                    SlashArc(px + 20, pcy + 8, 46, 0.7f, 3.5f, w * 0.6f, Clamp01(k * 1.8f - 0.2f), col, 0.8f * (1 - k));
                    if (heavy) SlashArc(px + 16, pcy + 2, 68, -1.2f, 1.9f, w * 0.7f, Clamp01(k * 1.5f - 0.1f), C(255, 220, 150), 1 - k);
                }
            }
            else if (_eType == "venom")
            {
                float k = Phase(et, 0.12f, MathF.Max(0.05f, _eHit - 0.12f));
                if (k > 0 && k < 1)
                {
                    float sx = ex - 34, sy = ecy - 12, tx = px + 26, ty = pcy;
                    for (int j = 3; j >= 1; j--)
                    {
                        float uu = Clamp01(k - j * 0.07f);
                        float xx = LerpF(sx, tx, uu), yy = LerpF(sy, ty, uu) - MathF.Sin(uu * MathF.PI) * 48;
                        Glow(xx, yy, 14 - j * 2, C(120, 220, 90), 90);
                    }
                    float gx = LerpF(sx, tx, k), gy = LerpF(sy, ty, k) - MathF.Sin(k * MathF.PI) * 48;
                    Orb(gx, gy, 12 + MathF.Sin(time * 18) * 1.5f, C(110, 210, 80), C(210, 255, 170), 1, time);
                }
            }
            else if (_eType == "breath")
            {
                float bk = Phase(et, 0.18f, 0.14f);
                float fade = 1 - Phase(et, 0.70f, 0.24f);
                float mouthX = ex - 30, mouthY = ecy - 10;
                Glow(mouthX, mouthY, 40 + MathF.Sin(time * 20) * 5, C(255, 160, 50), (bk > 0 && bk < 1 ? 120 * fade : 0) + 40);
                if (bk > 0 && fade > 0)
                {
                    float reach = 520 * EaseOut(bk);
                    float spread = 0.10f + 0.34f * EaseOut(bk) + MathF.Sin(time * 26) * 0.02f;
                    float flick = 0.85f + MathF.Sin(time * 31) * 0.15f;
                    (Color col, float alpha, float sp, float ln)[] layers =
                    {
                        (C(255, 70, 20), 0.32f, 1.0f, 1.0f),
                        (C(255, 140, 40), 0.42f, 0.78f, 0.88f),
                        (C(255, 224, 120), 0.5f, 0.5f, 0.66f),
                        (C(255, 250, 220), 0.65f, 0.24f, 0.42f),
                    };
                    foreach (var L in layers)
                    {
                        float rr = reach * L.ln;
                        float sp = spread * L.sp * flick;
                        float yUp = mouthY - MathF.Tan(sp) * rr;
                        float yDn = mouthY + MathF.Tan(sp * 1.12f) * rr;
                        byte a = A(255 * L.alpha * fade);
                        var c = C(L.col.R, L.col.G, L.col.B, a);
                        var m0 = new Vector2(mouthX + 4, mouthY - 4);
                        var m1 = new Vector2(mouthX + 4, mouthY + 5);
                        var tip = new Vector2(mouthX - rr, mouthY);
                        DrawTriangle(m0, new Vector2(mouthX - rr, yUp), tip, c);
                        DrawTriangle(m0, tip, m1, c);
                        DrawTriangle(m1, tip, new Vector2(mouthX - rr, yDn), c);
                    }
                    for (int i = 0; i < 16; i++)
                    {
                        float f = ((i * 0.137f + time * 1.7f) % 1);
                        float dist = f * reach;
                        float spreadPx = MathF.Tan(spread * 0.9f) * dist;
                        float pyy = mouthY + MathF.Sin(i * 2.7f + time * 9) * spreadPx * 0.72f;
                        float pxx = mouthX - dist;
                        int s = i % 3 == 0 ? 4 : 2;
                        DrawRectangle((int)pxx, (int)pyy, s, s, C(255, 220 - (i % 3) * 40, 120, A(205 * fade * (1 - f * 0.5f))));
                    }
                }
            }
        }
    }

    private void Spawn(float x, float y, Color c, int n)
    {
        var rng = Random.Shared;
        for (int i = 0; i < n; i++)
            _parts.Add(new Particle
            {
                X = x,
                Y = y,
                Vx = (float)(rng.NextDouble() - 0.5) * 350,
                Vy = (float)(rng.NextDouble() - 0.5) * 350 - 180,
                Life = 0.3f + (float)rng.NextDouble() * 0.5f,
                MLife = 0.3f + (float)rng.NextDouble() * 0.5f,
                Col = c,
                Sz = 2 + rng.Next(4)
            });
    }

    private void AddFloat(string t, bool crit, float x, float y)
    { _floats.Add(new FloatText { Text = t, Critical = crit, X = x, Y = y, Life = crit ? 1.4f : 0.9f, MaxLife = crit ? 1.4f : 0.9f }); }

    private static void DrawTC(string t, int x, int y, int fs, Color c)
    { int tw = MeasureText(t, fs); DrawText(t, x - tw / 2, y, fs, c); }

    // CLASES (no structs) para mutación directa en Update()
    private class Particle { public float X, Y, Vx, Vy, Life, MLife; public Color Col; public int Sz; }
    private class FloatText { public string Text = ""; public bool Critical; public float X, Y, Life, MaxLife; }
}
