(function () {
    'use strict';

    const W = 800, H = 450;
    // Accesibilidad: con movimiento reducido se desactivan temblores y destellos.
    const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let canvas, ctx, offscreen, offCtx;
    let scale = 1;
    let animTime = 0, lastTime = 0;
    let state = null;
    let animState = { atk: 0, hit: 0, shakeX: 0, shakeY: 0, flash: 0, breath: 0, hitPlayer: 0, crit: 0 };
    // Partículas de combate (chispas, sangre, polvo)
    let particles = [];
    // Barra de vida animada (valor fantasma al recibir daño)
    let hpGhost = {};
    // Travel animation state (3D tunnel)
    let travelState = { active: false, fromLoc: 'village', toLoc: 'village', progress: 0, duration: 1.8 };
    let nextState = null;
    let transitioning = false;

    const COLORS = {
        black: [0, 0, 0], white: [255, 255, 255], red: [255, 60, 60],
        green: [60, 200, 60], yellow: [255, 220, 60], blue: [60, 120, 255],
        purple: [160, 80, 200], cyan: [80, 200, 230], orange: [255, 160, 40],
        grey: [160, 160, 170], darkGrey: [80, 80, 90], gold: [255, 200, 50],
        darkRed: [180, 40, 40], brown: [120, 70, 30], skin: [230, 190, 150],
        steel: [160, 170, 190], hpGreen: [60, 220, 60], hpYellow: [240, 200, 40],
        hpRed: [240, 60, 60]
    };

    // ── Localización (es/en) ──────────────────────────────────────────────────
    function getLanguage() {
        try {
            const saved = localStorage.getItem('TextRPG_lang');
            if (saved === 'es' || saved === 'en') return saved;
        } catch (e) {}
        try {
            const nav = (navigator.language || 'es').toLowerCase();
            return nav.indexOf('en') === 0 ? 'en' : 'es';
        } catch (e) { return 'es'; }
    }

    function setLanguageAndReload(lang) {
        const next = String(lang || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'es';
        try { localStorage.setItem('TextRPG_lang', next); } catch (e) {}
        window.location.reload();
    }

    function L(es, en) {
        return getLanguage() === 'en' ? en : es;
    }

    function rgb(r, g, b, a) {
        if (a !== undefined) return `rgba(${r|0},${g|0},${b|0},${a})`;
        return `rgb(${r|0},${g|0},${b|0})`;
    }

    // ── Partículas y efectos de luz ───────────────────────────────────────────
    function spawnParticles(x, y, count, colors, speed, life, gravity) {
        if (reduceMotion) count = Math.min(count, 4);
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = speed * (0.35 + Math.random() * 0.75);
            particles.push({
                x: x, y: y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - speed * 0.25,
                life: life * (0.6 + Math.random() * 0.6),
                max: life,
                size: 1.5 + Math.random() * 2.5,
                color: colors[(Math.random() * colors.length) | 0],
                grav: gravity === undefined ? 260 : gravity
            });
        }
        if (particles.length > 160) particles.splice(0, particles.length - 160);
    }

    function spawnCombatBurst(isCrit) {
        const cols = isCrit
            ? [[255, 220, 80], [255, 160, 40], [255, 255, 220], [230, 70, 40]]
            : [[255, 255, 255], [200, 220, 255], [255, 210, 120], [255, 110, 80]];
        spawnParticles(580, 135, isCrit ? 38 : 16, cols, isCrit ? 240 : 150, isCrit ? 0.8 : 0.55, 320);
        spawnParticles(120, 140, isCrit ? 12 : 6, [[255, 120, 100], [255, 200, 140]], 110, 0.5, 280);
    }

    function updateParticles(dt) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life -= dt;
            if (p.life <= 0) { particles.splice(i, 1); continue; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.grav * dt;
            p.vx *= 0.98;
        }
    }

    function drawParticles() {
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            const t = Math.max(0, Math.min(1, p.life / p.max));
            const s = Math.max(1, Math.round(p.size * t));
            offCtx.fillStyle = rgb(p.color[0], p.color[1], p.color[2], t);
            offCtx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
        }
    }

    function drawRadialGlow(cx, cy, radius, r, g, b, alpha) {
        if (radius <= 0 || alpha <= 0) return;
        const grd = offCtx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grd.addColorStop(0, rgb(r, g, b, alpha));
        grd.addColorStop(0.5, rgb(r, g, b, alpha * 0.35));
        grd.addColorStop(1, rgb(r, g, b, 0));
        offCtx.fillStyle = grd;
        offCtx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    function drawShadow(cx, cy, rx, ry, alpha) {
        offCtx.fillStyle = rgb(0, 0, 0, alpha === undefined ? 0.35 : alpha);
        offCtx.beginPath();
        offCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        offCtx.fill();
    }

    // ── Iconos vectoriales dibujados en el lienzo (1.5.0: sin emojis) ─────────
    function drawIconOn(c, name, cx, cy, size, r, g, b, a) {
        if (!c || size <= 0) return;
        const s = size / 24;
        c.save();
        c.translate(cx - size / 2, cy - size / 2);
        c.scale(s, s);
        c.lineWidth = 2;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = rgb(r, g, b, a === undefined ? 1 : a);
        c.fillStyle = c.strokeStyle;
        switch (name) {
            case 'speaker':
                c.beginPath();
                c.moveTo(4, 9); c.lineTo(7, 9); c.lineTo(12, 5); c.lineTo(12, 19); c.lineTo(7, 15); c.lineTo(4, 15); c.closePath();
                c.stroke();
                c.beginPath(); c.arc(12, 12, 5, -0.75, 0.75); c.stroke();
                c.beginPath(); c.arc(12, 12, 9, -0.7, 0.7); c.stroke();
                break;
            case 'speakerOff':
                c.beginPath();
                c.moveTo(4, 9); c.lineTo(7, 9); c.lineTo(12, 5); c.lineTo(12, 19); c.lineTo(7, 15); c.lineTo(4, 15); c.closePath();
                c.stroke();
                c.beginPath(); c.moveTo(16, 9); c.lineTo(21, 15); c.moveTo(21, 9); c.lineTo(16, 15); c.stroke();
                break;
            case 'moon':
                c.beginPath();
                c.arc(12, 12, 8.5, 0.5, Math.PI * 2 - 0.5, false);
                c.arc(15, 12, 7.2, Math.PI * 2 - 0.741, 0.741, true);
                c.closePath();
                c.fill();
                break;
            case 'target':
                c.beginPath(); c.arc(12, 12, 8.5, 0, Math.PI * 2); c.stroke();
                c.beginPath(); c.arc(12, 12, 4.8, 0, Math.PI * 2); c.stroke();
                c.beginPath(); c.arc(12, 12, 1.6, 0, Math.PI * 2); c.fill();
                break;
            case 'sword':
                c.save();
                c.translate(12, 12); c.rotate(Math.PI / 4);
                c.beginPath();
                c.moveTo(0, -10); c.lineTo(2.2, -6.5); c.lineTo(2.2, 3); c.lineTo(-2.2, 3); c.lineTo(-2.2, -6.5); c.closePath();
                c.stroke();
                c.beginPath(); c.moveTo(-5, 3); c.lineTo(5, 3); c.moveTo(0, 3); c.lineTo(0, 8.5); c.stroke();
                c.restore();
                break;
            case 'shield':
                c.beginPath();
                c.moveTo(12, 3); c.lineTo(19, 6); c.lineTo(19, 11);
                c.bezierCurveTo(19, 15.8, 16.2, 19.3, 12, 21);
                c.bezierCurveTo(7.8, 19.3, 5, 15.8, 5, 11);
                c.lineTo(5, 6); c.closePath(); c.stroke();
                break;
            case 'heart':
                c.beginPath();
                c.moveTo(12, 20);
                c.bezierCurveTo(5, 15.2, 4, 11, 4, 8.8);
                c.bezierCurveTo(4, 5.8, 6.4, 4, 8.8, 4);
                c.bezierCurveTo(10.4, 4, 11.5, 4.9, 12, 6.2);
                c.bezierCurveTo(12.5, 4.9, 13.6, 4, 15.2, 4);
                c.bezierCurveTo(17.6, 4, 20, 5.8, 20, 8.8);
                c.bezierCurveTo(20, 11, 19, 15.2, 12, 20);
                c.closePath(); c.fill();
                break;
            case 'star':
                for (let i = 0; i < 10; i++) {
                    const ang = -Math.PI / 2 + i * Math.PI / 5;
                    const rad = i % 2 === 0 ? 9 : 4.2;
                    const px = 12 + Math.cos(ang) * rad;
                    const py = 12 + Math.sin(ang) * rad;
                    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
                }
                c.closePath(); c.fill();
                break;
            case 'flame':
                c.beginPath();
                c.moveTo(12, 3);
                c.bezierCurveTo(13, 7, 17, 8.5, 17, 13);
                c.bezierCurveTo(17, 16, 15, 18, 12, 18);
                c.bezierCurveTo(9, 18, 7, 16, 7, 13);
                c.bezierCurveTo(7, 11, 8, 9.8, 9.2, 8.8);
                c.bezierCurveTo(9.2, 10.6, 10, 11.6, 11, 12);
                c.bezierCurveTo(10.6, 9, 11, 5.8, 12, 3);
                c.closePath(); c.stroke();
                break;
            case 'bolt':
                c.beginPath();
                c.moveTo(13, 2); c.lineTo(4, 14); c.lineTo(10, 14); c.lineTo(9, 22); c.lineTo(20, 10); c.lineTo(14, 10); c.closePath();
                c.fill();
                break;
            case 'dice':
                c.beginPath();
                c.rect(4, 4, 16, 16);
                c.stroke();
                c.beginPath(); c.arc(8.5, 8.5, 1.4, 0, Math.PI * 2); c.fill();
                c.beginPath(); c.arc(15.5, 8.5, 1.4, 0, Math.PI * 2); c.fill();
                c.beginPath(); c.arc(12, 12, 1.4, 0, Math.PI * 2); c.fill();
                c.beginPath(); c.arc(8.5, 15.5, 1.4, 0, Math.PI * 2); c.fill();
                c.beginPath(); c.arc(15.5, 15.5, 1.4, 0, Math.PI * 2); c.fill();
                break;
            default:
                c.beginPath(); c.arc(12, 12, 6, 0, Math.PI * 2); c.stroke();
                break;
        }
        c.restore();
    }

    function drawIcon(name, cx, cy, size, r, g, b, a) {
        drawIconOn(offCtx, name, cx, cy, size, r, g, b, a);
    }

    function textShadow(text, x, y, color, shadow) {
        offCtx.fillStyle = shadow || 'rgba(0,0,0,0.7)';
        offCtx.fillText(text, x + 1, y + 1);
        offCtx.fillStyle = color;
        offCtx.fillText(text, x, y);
    }

    function init(canvasId, pixelScale) {
        canvas = document.getElementById(canvasId);
        if (!canvas) { console.error('Canvas not found'); return false; }
        ctx = canvas.getContext('2d');
        if (!ctx) return false;
        ctx.imageSmoothingEnabled = false;
        try { document.documentElement.lang = getLanguage(); } catch (e) {}

        canvas.width = W;
        canvas.height = H;
        scale = pixelScale || 2;

        offscreen = document.createElement('canvas');
        offscreen.width = W;
        offscreen.height = H;
        offCtx = offscreen.getContext('2d');
        offCtx.imageSmoothingEnabled = false;

        // El tamaño en pantalla lo decide el CSS (.canvas-wrapper canvas).

        lastTime = performance.now();
        requestAnimationFrame(loop);
        return true;
    }

    // Paletas de colores por localización (para transición de viaje)
    const LOC_PALETTES = {
        village: { p: [55, 38, 22], s: [255, 210, 80] },
        forest:  { p: [10, 22, 6],  s: [50, 150, 45] },
        cave:    { p: [6, 4, 8],    s: [60, 140, 230] },
        ruins:   { p: [45, 30, 16], s: [255, 200, 70] },
        delta:   { p: [14, 10, 24], s: [80, 200, 180] },
        dungeon: { p: [8, 2, 12],   s: [255, 100, 20] },
    };

    function lerpColor(a, b, t) {
        return [
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t,
            a[2] + (b[2] - a[2]) * t
        ];
    }

    function pushState(s) {
        if (!s) return;
        // Detectar viaje: cuando la pantalla cambia a MainMenu después de haber seleccionado Travel
        if (state && state.screen === 'Travel' && s.screen !== 'Travel' && s.location && state.location) {
            if (s.location !== state.location) {
                travelState.active = true;
                travelState.fromLoc = state.location;
                travelState.toLoc = s.location;
                travelState.progress = 0;
            }
        }
        if (state && state.screen === 'Combat' && s.screen === 'Combat' && s.combatRound !== state.combatRound) {
            animState.atk = 0.3;
            animState.hit = 0.5;
            animState.hitPlayer = 0.5;
            animState.crit = s.animations && s.animations.isCritical ? 1 : 0;
            spawnCombatBurst(s.animations && s.animations.isCritical);
            if (!reduceMotion) {
                animState.shakeX = s.animations.isCritical ? 10 : 4;
                animState.shakeY = s.animations.isCritical ? 6 : 2;
                animState.flash = s.animations.isCritical ? 0.8 : 0.35;
            }
        }
        if (state && state.screen !== 'Victory' && s.screen === 'Victory') {
            spawnParticles(W / 2, 170, 30, [[255, 220, 80], [255, 250, 200], [255, 170, 50]], 210, 0.9, 160);
        }
        if (state && state.screen !== 'Combat' && s.screen === 'Combat' && !reduceMotion) {
            animState.shakeX = 2; animState.shakeY = 1; animState.flash = 0.2;
        }
        // El objeto llega ya deserializado desde Blazor: clonarlo otra vez duplicaba el coste de cada acción.
        state = s;
        animState.breath = 0;
    }

    function loop(now) {
        let dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        animTime += dt;

        if (animState.atk > 0) animState.atk = Math.max(0, animState.atk - dt);
        if (animState.hit > 0) animState.hit = Math.max(0, animState.hit - dt);
        if (animState.shakeX > 0) animState.shakeX *= 0.92;
        if (animState.shakeY > 0) animState.shakeY *= 0.92;
        if (animState.flash > 0) animState.flash = Math.max(0, animState.flash - dt * 3);
        if (animState.hitPlayer > 0) animState.hitPlayer = Math.max(0, animState.hitPlayer - dt);
        if (animState.crit > 0) animState.crit = Math.max(0, animState.crit - dt);
        animState.breath += dt * 2.5;
        updateParticles(dt);

        render();
        ctx.drawImage(offscreen, 0, 0);
        renderClassPreviews();
        requestAnimationFrame(loop);
    }

    function render() {
        if (!offCtx) return;
        offCtx.imageSmoothingEnabled = false;

        if (!state) {
            offCtx.fillStyle = '#0a0e1e';
            offCtx.fillRect(0, 0, W, H);
            return;
        }

        //  Travel animation overrides everything 
        if (travelState.active) {
            travelState.progress += travelState.progress < 1 ? 0.016 / travelState.duration : 0;
            drawTravelAnimation();
            if (travelState.progress >= 1) {
                travelState.active = false;
            }
            drawLog();
            return;
        }

        drawBackground();
        // Vignette
        let vgTop = offCtx.createLinearGradient(0, 0, 0, 80);
        vgTop.addColorStop(0, 'rgba(0,0,0,0.55)');
        vgTop.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = vgTop;
        offCtx.fillRect(0, 0, W, 80);
        let vgBot = offCtx.createLinearGradient(0, H - 80, 0, H);
        vgBot.addColorStop(0, 'rgba(0,0,0,0)');
        vgBot.addColorStop(1, 'rgba(0,0,0,0.55)');
        offCtx.fillStyle = vgBot;
        offCtx.fillRect(0, H - 80, W, 80);
        if (state.screen === 'Title') { drawTitle(); drawSfxIcon(); return; }
        if (state.screen === 'CreateCharacter') { drawCharacterSelect(); drawSfxIcon(); return; }

        let sx = !reduceMotion && animState.shakeX > 0.5 ? (Math.sin(animTime * 130) * animState.shakeX) : 0;
        let sy = !reduceMotion && animState.shakeY > 0.5 ? (Math.cos(animTime * 150) * animState.shakeY) : 0;

        offCtx.save();
        offCtx.translate(sx, sy);

        if (state.screen === 'Combat' || state.screen === 'Victory' || state.screen === 'Defeat') {
            drawCombat();
            drawParticles();
            // Combat red tint
            offCtx.fillStyle = 'rgba(200,30,30,0.16)';
            offCtx.fillRect(-20, -20, W + 40, H + 40);
        } else {
            drawMainScene();
            drawParticles();
        }

        offCtx.restore();

        // Viñeta radial cinematográfica
        const vg = offCtx.createRadialGradient(W / 2, H * 0.46, H * 0.32, W / 2, H * 0.5, W * 0.70);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.52)');
        offCtx.fillStyle = vg;
        offCtx.fillRect(0, 0, W, H);

        if (animState.flash > 0 && !reduceMotion) {
            let c = state.animations && state.animations.isCritical ? [255, 200, 50] : [255, 255, 255];
            offCtx.fillStyle = rgb(c[0], c[1], c[2], animState.flash * 0.6);
            offCtx.fillRect(0, 0, W, H);
        }

        drawSfxIcon();
        drawLog();
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  BACKGROUND — dispatcher
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawBackground() {
        let loc = state.location || 'village';
        switch (loc) {
            case 'village': drawBgVillage(); break;
            case 'forest':  drawBgForest();  break;
            case 'cave':    drawBgCave();    break;
            case 'ruins':   drawBgRuins();   break;
            case 'delta':   drawBgDelta();   break;
            case 'dungeon': drawBgDungeon(); break;
            default: bgGrad([10, 14, 28], [16, 20, 38]); break;
        }
        // Capa de atmósfera animada (nubes, luces, partículas, niebla)
        drawAtmosphere(loc);
        // Foreground depth layer
        drawForeground(loc);
    }

    /** Dibuja elementos de primer plano para efecto de profundidad 3D. */
    function drawForeground(loc) {
        // Base oscura inferior
        let fg = offCtx.createLinearGradient(0, H - 30, 0, H);
        fg.addColorStop(0, 'rgba(0,0,0,0.35)');
        fg.addColorStop(1, 'rgba(0,0,0,0.7)');
        offCtx.fillStyle = fg;
        offCtx.fillRect(0, H - 30, W, 30);

        switch (loc) {
            case 'village':
                for (let i = 0; i < 20; i++) {
                    let gx = (i * 53 + 17) % W;
                    let gh = 8 + (i % 4) * 3;
                    fillRect(gx, H - gh, 2, gh, 20, 40, 15, 0.55);
                    fillRect(gx + 3, H - gh + 2, 1, gh - 2, 30, 55, 20, 0.4);
                }
                break;
            case 'forest':
                for (let i = 0; i < 25; i++) {
                    let fx = (i * 37 + 11) % W;
                    let fh = 12 + (i % 5) * 4;
                    let a = 0.35 + (i % 3) * 0.08;
                    fillCircle(fx, H - fh + 4, fh / 2, rgb(8, 30, 12, a));
                    fillCircle(fx + 5, H - fh + 6, fh / 3, rgb(12, 40, 16, a - 0.1));
                }
                break;
            case 'cave':
                for (let i = 0; i < 8; i++) {
                    let rx = (i * 97 + 31) % W;
                    let rs = 12 + (i % 3) * 8;
                    fillCircle(rx, H + 5, rs, rgb(15, 12, 10, 0.6));
                    fillCircle(rx + 3, H - 2, rs - 4, rgb(25, 20, 18, 0.45));
                }
                break;
            case 'ruins':
                for (let i = 0; i < 12; i++) {
                    let rx = (i * 67 + 23) % W;
                    fillRect(rx, H - 10, 6 + (i % 3) * 4, 10, 30, 25, 20, 0.55);
                    fillRect(rx + 2, H - 8, 3 + (i % 2) * 2, 6, 45, 35, 28, 0.4);
                }
                break;
            case 'delta':
                for (let i = 0; i < 15; i++) {
                    let dx = (i * 43 + 7) % W;
                    let dh = 6 + (i % 3) * 5;
                    fillRect(dx, H - dh, 3, dh, 15, 25, 18, 0.6);
                    fillCircle(dx + 1, H - dh - 2, 3, rgb(25, 40, 30, 0.45));
                }
                break;
            case 'dungeon':
                for (let i = 0; i < 10; i++) {
                    let dx = (i * 73 + 13) % W;
                    fillRect(dx, H - 6, 8, 6, 40, 35, 30, 0.6);
                    fillRect(dx + 2, H - 8, 4, 4, 55, 45, 40, 0.45);
                }
                break;
        }

        // Detalles de primer plano por localización
        if (loc === 'village') {
            for (let i = 0; i < 26; i++) {
                let gx = (i * 47 + 9) % W;
                let sway = Math.sin(animTime * 1.5 + i) * 2;
                fillRect(gx + sway, H - 24, 2, 10 + (i % 3) * 5, 26, 52, 26, 0.7);
            }
        } else if (loc === 'forest') {
            for (let i = 0; i < 16; i++) {
                let fx = (i * 59 + 14) % W;
                let fh = 20 + (i % 4) * 12;
                for (let k = 0; k < 5; k++) {
                    let ang = Math.sin(animTime * 1.2 + i + k) * 3;
                    fillRect(fx + k * 4 - 8 + ang, H - fh - k * 2, 3, fh, 10, 46, 18, 0.75);
                }
            }
        } else if (loc === 'cave') {
            for (let i = 0; i < 10; i++) {
                let rx = (i * 83 + 5) % W;
                let rs = 16 + (i % 3) * 10;
                fillCircle(rx, H + 8, rs, rgb(18, 14, 12, 0.85));
                fillCircle(rx - 4, H + 4, rs - 6, rgb(34, 28, 24, 0.5));
            }
        } else if (loc === 'ruins') {
            for (let i = 0; i < 18; i++) {
                let gx = (i * 61 + 7) % W;
                let sway = Math.sin(animTime * 1.1 + i) * 2;
                fillRect(gx + sway, H - 22 - (i % 3) * 6, 2, 18, 38, 80, 32, 0.6);
                fillRect(gx + 3, H - 16 - (i % 2) * 5, 1, 12, 52, 100, 44, 0.45);
            }
        } else if (loc === 'delta') {
            for (let i = 0; i < 20; i++) {
                let rx = (i * 53 + 11) % W;
                let rl = 16 + (i % 4) * 10;
                let sway = Math.sin(animTime * 1.4 + i * 1.3) * 2.5;
                fillRect(rx + sway, H - 18 - rl, 2, rl, 34, 54, 28, 0.75);
                fillCircle(rx + sway, H - 20 - rl, 2.5, rgb(70, 52, 26, 0.8));
            }
        } else if (loc === 'dungeon') {
            for (let i = 0; i < 12; i++) {
                let dx = (i * 67 + 20) % W;
                fillRect(dx, H - 8, 7, 8, 28, 20, 30, 0.75);
                let glow = 0.35 + Math.sin(animTime * 2 + i) * 0.2;
                fillRect(dx + 2, H - 3, 3, 1, 255, 140, 40, glow);
            }
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  ATMÓSFERA — capas vivas: nubes, luces, motas, niebla, rayos (parallax)
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawAtmosphere(loc) {
        switch (loc) {
            case 'village': {
                drawCloudLayer(34, 0.10, [130, 118, 170], 4);
                drawCloudLayer(70, 0.07, [118, 104, 158], 7);
                // Halos cálidos de ventanas y faroles del camino
                for (let i = 0; i < 6; i++) {
                    let wx = 146 + i * 128;
                    let wy = H - 73;
                    let fl = 0.75 + Math.sin(animTime * 2.4 + i * 1.7) * 0.15 + Math.sin(animTime * 7.3 + i) * 0.06;
                    drawRadialGlow(wx, wy, 30, 255, 190, 90, 0.11 * fl);
                }
                for (let i = 0; i < 4; i++) {
                    let lx = 66 + i * 212;
                    let lh = 26;
                    fillRect(lx, H - 64, 3, lh, 38, 28, 20, 0.9);
                    fillRect(lx - 4, H - 68, 11, 5, 54, 42, 30, 0.95);
                    fillRect(lx - 3, H - 67, 9, 1, 88, 70, 48, 0.8);
                    let fl2 = 0.72 + Math.sin(animTime * 4 + i * 2.1) * 0.28;
                    fillRect(lx, H - 63, 3, 4, 255, 210, 110, 0.9 * fl2);
                    drawRadialGlow(lx + 1.5, H - 60, 32, 255, 180, 80, 0.17 * fl2);
                }
                drawMotes(20, [255, 226, 170], 0.14, 0.6);
                break;
            }
            case 'forest': {
                drawCloudLayer(26, 0.10, [64, 120, 86], 3);
                // Haces de luz filtrados entre las copas
                for (let i = 0; i < 5; i++) {
                    let lx = 60 + i * 160 + Math.sin(animTime * 0.4 + i) * 18;
                    let a = 0.075 + Math.sin(animTime * 0.8 + i * 1.9) * 0.035;
                    let g = offCtx.createLinearGradient(lx, 0, lx + 70, H * 0.85);
                    g.addColorStop(0, rgb(190, 255, 200, a));
                    g.addColorStop(1, rgb(190, 255, 200, 0));
                    offCtx.fillStyle = g;
                    offCtx.beginPath();
                    offCtx.moveTo(lx, 0); offCtx.lineTo(lx + 26, 0);
                    offCtx.lineTo(lx + 120, H); offCtx.lineTo(lx + 44, H);
                    offCtx.closePath(); offCtx.fill();
                }
                drawMotes(26, [190, 255, 170], 0.2, 0.5);
                drawFireflies(14, 0.9, [210, 255, 130]);
                drawMistBand(H * 0.62, H * 0.16, [90, 150, 110], 0.10, 0.6);
                break;
            }
            case 'cave': {
                drawRadialGlow(W * 0.5, H * 0.42, 140, 80, 140, 220, 0.13 + Math.sin(animTime * 0.6) * 0.03);
                drawDrips(10);
                drawMotes(16, [140, 200, 240], 0.14, 0.4);
                drawMistBand(H * 0.7, H * 0.2, [60, 90, 130], 0.10, 0.4);
                break;
            }
            case 'ruins': {
                drawCloudLayer(38, 0.11, [232, 170, 108], 5);
                // Rayos del sol poniente
                for (let i = 0; i < 4; i++) {
                    let a = 0.055 + Math.sin(animTime * 0.5 + i * 1.4) * 0.025;
                    let tipX = W / 2 + (i - 1.5) * 190;
                    let g = offCtx.createLinearGradient(W / 2, 40, tipX, H);
                    g.addColorStop(0, rgb(255, 212, 126, a));
                    g.addColorStop(1, rgb(255, 212, 126, 0));
                    offCtx.fillStyle = g;
                    offCtx.beginPath();
                    offCtx.moveTo(W / 2 - 12, 40); offCtx.lineTo(W / 2 + 16, 40);
                    offCtx.lineTo(tipX + 70, H); offCtx.lineTo(tipX - 50, H);
                    offCtx.closePath(); offCtx.fill();
                }
                drawMotes(26, [244, 214, 154], 0.18, 0.45);
                drawFireflies(8, 0.8, [255, 214, 90]);
                break;
            }
            case 'delta': {
                drawCloudLayer(32, 0.09, [126, 116, 160], 3);
                // Ondas concéntricas en el agua
                for (let i = 0; i < 5; i++) {
                    let rx = 110 + i * 150;
                    let ry = H - 24 - (i % 2) * 7;
                    let t = (animTime * 0.42 + i * 0.37) % 1;
                    offCtx.strokeStyle = rgb(150, 224, 204, (1 - t) * 0.26);
                    offCtx.lineWidth = 1;
                    offCtx.beginPath();
                    offCtx.ellipse(rx, ry, 8 + t * 28, 2 + t * 6, 0, 0, Math.PI * 2);
                    offCtx.stroke();
                }
                drawMotes(16, [150, 224, 204], 0.12, 0.35);
                drawMistBand(H * 0.55, H * 0.22, [96, 140, 128], 0.12, 0.35);
                break;
            }
            case 'dungeon': {
                // Antorchas en los pilares con parpadeo
                for (let i = 0; i < 5; i++) {
                    let tx = 40 + i * W / 4 + 38;
                    let ty = H * 0.42;
                    let fl = 0.65 + Math.sin(animTime * 8 + i * 2.4) * 0.2 + Math.sin(animTime * 17 + i) * 0.08;
                    fillRect(tx - 3, ty + 4, 6, 10, 48, 38, 34, 0.9);
                    fillRect(tx - 2, ty + 2, 4, 4, 72, 58, 46, 0.9);
                    fillCircle(tx, ty - 2, 4 + Math.sin(animTime * 10 + i) * 1.2, rgb(255, 150, 40, 0.85 * fl));
                    fillCircle(tx, ty - 5, 2.4 + Math.sin(animTime * 12 + i * 1.3) * 0.9, rgb(255, 232, 140, 0.9 * fl));
                    drawRadialGlow(tx, ty - 2, 55 + Math.sin(animTime * 5 + i) * 6, 255, 130, 40, 0.16 * fl);
                }
                drawMotes(24, [255, 132, 52], 0.26, 0.8, true);
                drawRadialGlow(W * 0.5, H - 10, 230, 220, 60, 20, 0.10 + Math.sin(animTime * 1.5) * 0.03);
                break;
            }
        }
    }

    function drawCloudLayer(y, alpha, color, speed) {
        const drift = (animTime * speed) % (W + 260);
        for (let i = 0; i < 5; i++) {
            const cx = ((i * 216 + drift + i * i * 37) % (W + 280)) - 140;
            const cy = y + Math.sin(i * 1.7) * 10 + Math.sin(animTime * 0.3 + i) * 3;
            fillCircle(cx, cy, 18 + (i % 2) * 6, rgb(color[0], color[1], color[2], alpha * 0.7));
            fillCircle(cx + 26, cy - 5, 20, rgb(color[0], color[1], color[2], alpha));
            fillCircle(cx + 54, cy + 2, 15, rgb(color[0], color[1], color[2], alpha * 0.8));
            fillCircle(cx + 78, cy + 5, 11, rgb(color[0], color[1], color[2], alpha * 0.6));
            fillCircle(cx - 16, cy + 4, 12, rgb(color[0], color[1], color[2], alpha * 0.55));
        }
    }

    function drawMotes(count, color, alpha, speed, rising) {
        for (let i = 0; i < count; i++) {
            const bx = ((i * 173 + 31) % W);
            const by = ((i * 97 + 41) % (H * 0.7)) + H * 0.12;
            let px = bx + Math.sin(animTime * speed + i * 2.3) * 26;
            let py = by + Math.cos(animTime * speed * 0.8 + i * 1.7) * 16;
            if (rising) py = H - 20 - ((animTime * (22 + (i % 5) * 9) + i * 47) % (H * 0.85));
            const tw = 0.5 + Math.sin(animTime * (1.2 + (i % 3) * 0.4) + i * 2.7) * 0.5;
            const s = 1 + (i % 2);
            fillCircle(px, py, s, rgb(color[0], color[1], color[2], alpha * (0.35 + 0.65 * tw)));
        }
    }

    function drawFireflies(count, alpha, color) {
        const c = color || [255, 224, 110];
        for (let i = 0; i < count; i++) {
            let px = W * 0.05 + (Math.sin(animTime * 0.55 + i * 2.4) * 0.5 + 0.5) * W * 0.9;
            let py = H * 0.28 + (Math.cos(animTime * 0.45 + i * 3.1) * 0.5 + 0.5) * H * 0.5;
            let a = alpha * (0.35 + Math.sin(animTime * 2 + i * 2.7) * 0.3);
            if (a <= 0) continue;
            fillCircle(px, py, 1.6 + Math.sin(animTime * 3 + i) * 0.6, rgb(c[0], c[1], c[2], a));
            fillCircle(px, py, 5.5, rgb(c[0], c[1], c[2], a * 0.18));
        }
    }

    function drawDrips(count) {
        for (let i = 0; i < count; i++) {
            const dx = ((i * 149 + 23) % W);
            const t = (animTime * (0.3 + (i % 3) * 0.1) + i * 0.29) % 1;
            const dy = t * (H - 80) + 16;
            if (t < 0.92) fillRect(dx, dy, 1, 5, 160, 210, 240, 0.35);
            if (t > 0.84) fillCircle(dx, H - 42, 3 + (t - 0.84) * 40, rgb(130, 190, 230, 0.12));
        }
    }

    function drawMistBand(y, height, color, alpha, speed) {
        const g = offCtx.createLinearGradient(0, y - height, 0, y + height);
        g.addColorStop(0, rgb(color[0], color[1], color[2], 0));
        g.addColorStop(0.5, rgb(color[0], color[1], color[2], alpha + Math.sin(animTime * speed) * 0.02));
        g.addColorStop(1, rgb(color[0], color[1], color[2], 0));
        offCtx.fillStyle = g;
        offCtx.fillRect(0, y - height, W, height * 2);
    }

    function drawMountainRidge(baseY, height, color, offset, seed) {
        const shift = ((offset % 140) + 140) % 140;
        for (let i = -1; i < 9; i++) {
            const x = i * 140 + shift + ((seed * 53) % 140);
            const h = height * (0.55 + ((i + seed) % 5) * 0.13);
            drawTriangle(x, baseY - h, x - 96, baseY, x + 96, baseY, color[0], color[1], color[2], 0.85);
            drawTriangle(x - 4, baseY - h + 4, x + 2, baseY - h + 2, x + 2, baseY - h + h * 0.35, 240, 240, 255, 0.12);
        }
    }

    //  Helpers 
    function bgGrad(top, bot) {
        let g = offCtx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, rgb(top[0], top[1], top[2]));
        g.addColorStop(1, rgb(bot[0], bot[1], bot[2]));
        offCtx.fillStyle = g;
        offCtx.fillRect(0, 0, W, H);
    }

    function fillRect(x, y, w, h, r, g, b, a) {
        offCtx.fillStyle = a !== undefined ? `rgba(${r|0},${g|0},${b|0},${a})` : rgb(r, g, b);
        offCtx.fillRect(x, y, w, h);
    }

    function fillCircle(x, y, r, color) {
        offCtx.beginPath();
        offCtx.arc(x, y, Math.max(r, 0.5), 0, Math.PI * 2);
        offCtx.fill();
    }

    function drawTriangle(x1, y1, x2, y2, x3, y3, r, g, b, a) {
        offCtx.beginPath();
        offCtx.moveTo(x1, y1);
        offCtx.lineTo(x2, y2);
        offCtx.lineTo(x3, y3);
        offCtx.closePath();
        offCtx.fillStyle = a !== undefined ? `rgba(${r|0},${g|0},${b|0},${a})` : rgb(r, g, b);
        offCtx.fill();
    }

    // Silueta: casa con techo
    function drawHouse(x, y, w, h, rWall, gWall, bWall, rRoof, gRoof, bRoof, hasWindow) {
        // Techo
        drawTriangle(x + w / 2, y - h / 3, x - w / 4, y + h / 6, x + w + w / 4, y + h / 6, rRoof, gRoof, bRoof, 0.8);
        // Paredes
        fillRect(x, y, w, h, rWall, gWall, bWall, 0.8);
        // Ventana
        if (hasWindow) {
            fillRect(x + w / 2 - 3, y + h / 2 - 3, 6, 6, 255, 200, 80, 0.9);
            fillRect(x + w / 2 - 2, y + h / 2 - 5, 4, 2, 255, 220, 120, 0.5);
        }
    }

    // Silueta: árbol
    function drawTree(x, y, h, rTr, gTr, bTr, rFol, gFol, bFol, rFol2, gFol2, bFol2) {
        let aFol = 0.6, aFol2 = 0.5;
        // Tronco
        fillRect(x - 2, y, 4, h, rTr, gTr, bTr, 0.7);
        // Copa
        let cy = y - h / 3;
        fillCircle(x, cy, h / 3, rgb(rFol, gFol, bFol, aFol));
        fillCircle(x - h / 4, cy + h / 6, h / 4, rgb(rFol2, gFol2, bFol2, aFol2));
        fillCircle(x + h / 4, cy + h / 6, h / 4, rgb(rFol2, gFol2, bFol2, aFol2));
        fillCircle(x - h / 6, cy - h / 6, h / 5, rgb(rFol, gFol, bFol, aFol));
        fillCircle(x + h / 6, cy - h / 6, h / 5, rgb(rFol, gFol, bFol, aFol));
    }

    // Silueta: árbol de pantano
    function drawSwampTree(x, y, h, rTr, gTr, bTr, rFol, gFol, bFol) {
        fillRect(x - 2, y, 4, h / 2, rTr, gTr, bTr, 0.7);
        fillRect(x - 1, y + h / 2, 3, h / 4, rTr, gTr, bTr, 0.5);
        let bx = x + 8, by = y + h / 4;
        for (let i = 0; i < 5; i++)
            fillRect(bx + i * 3, by - i, 2, 3, rTr, gTr, bTr, 0.6);
        fillCircle(bx + 5, by - 8, 10, rgb(rFol, gFol, bFol, 0.5));
        fillCircle(bx + 12, by - 4, 8, rgb(rFol, gFol, bFol, 0.4));
        fillCircle(x - 3, y - h / 6, 8, rgb(rFol, gFol, bFol, 0.5));
    }

    // Estalactita
    function drawStalactite(x, y, h, r1, g1, b1, r2, g2, b2, r3, g3, b3) {
        drawTriangle(x, y, x - 6, y + h * 2 / 3, x + 6, y + h * 2 / 3, r1, g1, b1, 0.7);
        drawTriangle(x, y + h * 2 / 3, x - 3, y + h, x + 3, y + h, r3, g3, b3, 0.6);
        drawTriangle(x + 1, y, x - 3, y + h * 2 / 3, x + 5, y + h * 2 / 3, r2, g2, b2, 0.5);
    }

    // Columna
    function drawColumn(x, y, h, r, g, b, rs, gs, bs, fallen) {
        if (fallen) {
            fillRect(x - h / 2, y, h, 5, r, g, b, 0.7);
            fillRect(x - h / 2, y + 2, h - 4, 2, rs, gs, bs, 0.5);
            fillRect(x - h / 2 - 4, y - 2, 6, 8, r, g, b, 0.7);
            fillRect(x + h / 2 - 2, y - 1, 6, 6, r, g, b, 0.7);
        } else {
            fillRect(x - 3, y - h, 6, h, r, g, b, 0.7);
            fillRect(x - 2, y - h, 2, h, rs, gs, bs, 0.5);
            fillRect(x - 5, y - h, 10, 4, r, g, b, 0.7);
            fillRect(x - 5, y, 10, 3, r, g, b, 0.7);
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  ALDEA — noche, estrellas, luna, casas, árboles, luciérnagas
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawBgVillage() {
        bgGrad([18, 14, 35], [45, 30, 18]);
        // Montañas lejanas en dos capas (perspectiva atmosférica)
        drawMountainRidge(H - 126, 78, [38, 28, 52], animTime * 2.5, 3);
        drawMountainRidge(H - 108, 56, [54, 40, 48], animTime * 5, 7);
        let g = offCtx.createLinearGradient(0, 0, 0, H / 3);
        g.addColorStop(0, 'rgba(30,25,55,0.4)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = g;
        offCtx.fillRect(0, 0, W, H / 3);

        // Estrellas
        for (let i = 0; i < 25; i++) {
            let px = (Math.sin(animTime * 0.05 + i * 7.3) * 0.5 + 0.5) * W * 0.9 + W * 0.05;
            let py = (Math.sin(animTime * 0.03 + i * 11.7) * 0.5 + 0.5) * H * 0.3 + 5;
            let a = 0.35 + Math.sin(animTime * 1.5 + i * 2.3) * 0.3;
            fillCircle(px, py, 1 + (i % 3 === 0 ? 1 : 0), rgb(255, 240, 200, a));
        }

        // Luna creciente
        let mx = W - 120, my = 45;
        fillCircle(mx, my, 18, rgb(240, 230, 210, 0.8));
        fillCircle(mx + 5, my - 3, 14, rgb(18, 14, 35, 1));
        fillCircle(mx, my, 25, rgb(240, 230, 210, 0.1));

        // Árboles lejanos
        for (let i = 0; i < 5; i++) {
            let tx = 20 + i * W / 5 + Math.sin(i * 2.5) * 30;
            let th = 60 + (i % 3) * 30;
            drawTree(tx, H - 60 - th + 10, th, 15, 12, 20, 10, 18, 10, 8, 14, 8);
        }

        // Casas
        drawHouse(120, H - 95, 50, 40, 60, 40, 25, 130, 50, 30, true);
        drawHouse(260, H - 90, 45, 35, 55, 38, 22, 120, 45, 25, true);
        drawHouse(400, H - 100, 55, 45, 65, 45, 28, 140, 55, 35, true);
        drawHouse(560, H - 85, 40, 30, 50, 35, 20, 110, 40, 20, false);
        drawHouse(700, H - 92, 48, 38, 58, 40, 24, 125, 48, 28, true);
        drawHouse(850, H - 88, 42, 34, 52, 36, 22, 115, 42, 24, false);

        // Valla
        for (let i = 0; i < 12; i++) {
            let vx = 60 + i * 75;
            fillRect(vx, H - 42, 3, 12, 60, 40, 25);
            fillRect(vx + 5, H - 38, 50, 2, 50, 35, 20);
            fillRect(vx + 5, H - 34, 50, 2, 50, 35, 20);
        }

        // Camino
        fillRect(0, H - 18, W, 18, 80, 60, 35);
        fillRect(0, H - 16, W, 6, 60, 45, 25);

        // Luciérnagas
        for (let i = 0; i < 15; i++) {
            let px = W * 0.05 + (Math.sin(animTime * 0.6 + i * 2.1) * 0.5 + 0.5) * W * 0.9;
            let py = H * 0.3 + (Math.cos(animTime * 0.5 + i * 2.7) * 0.5 + 0.5) * H * 0.5;
            let sz = 1.5 + Math.sin(animTime * 2.5 + i * 3) * 0.8;
            let a = 0.4 + Math.sin(animTime * 2 + i * 3) * 0.3;
            fillCircle(px, py, Math.max(sz, 0.5), rgb(255, 220, 100, a));
            fillCircle(px, py, sz * 2.5, rgb(255, 220, 100, a * 0.25));
        }

        // Humo chimeneas
        for (let i = 0; i < 6; i++) {
            let hx = 145 + i * 140;
            let hy = H - 125 - Math.sin(animTime * 0.8 + i * 1.5) * 10;
            let a = 0.12 + Math.sin(animTime * 0.6 + i * 2.1) * 0.08;
            fillCircle(hx, hy, 4 + Math.sin(animTime * 1.2 + i * 1.8) * 2, rgb(180, 160, 140, a));
            fillCircle(hx + 3, hy - 8, 3 + Math.sin(animTime * 1.0 + i * 2.5) * 1.5, rgb(160, 140, 120, a * 0.7));
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  BOSQUE — árboles, rayos de luna, niebla, hongos, hojas
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawBgForest() {
        bgGrad([2, 14, 6], [8, 20, 5]);
        let g1 = offCtx.createLinearGradient(0, 0, 0, H);
        g1.addColorStop(0, 'rgba(20,55,25,0.3)');
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = g1;
        offCtx.fillRect(0, 0, W, H);
        let g2 = offCtx.createLinearGradient(0, H / 3, 0, H * 2 / 3);
        g2.addColorStop(0, 'rgba(35,90,45,0.2)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = g2;
        offCtx.fillRect(0, H / 3, W, H / 3);

        // Copa superior enmarcando la escena
        for (let i = 0; i < 15; i++) {
            let cx = i * 62 + Math.sin(animTime * 0.3 + i) * 6;
            fillCircle(cx, -6 + (i % 3) * 6, 34, rgb(4, 22, 8, 0.85));
            fillCircle(cx + 24, 6 + (i % 4) * 5, 22, rgb(8, 32, 12, 0.7));
        }

        // Árboles fondo
        let treeBg = [30, 100, 180, 280, 380, 480, 580, 680, 780, 880, 930];
        for (let tx of treeBg) {
            let th = 120 + (tx * 7 % 5) * 40;
            drawTree(tx, H - 30 - th + 15, th, 10, 20, 10, 8, 25, 12, 6, 20, 10);
        }

        // Árboles principales
        drawTree(60, H - 60, 130, 40, 25, 15, 20, 80, 25, 15, 60, 20);
        drawTree(180, H - 55, 120, 50, 30, 18, 25, 90, 30, 18, 70, 25);
        drawTree(350, H - 65, 140, 35, 20, 12, 22, 85, 28, 16, 65, 22);
        drawTree(520, H - 50, 110, 45, 28, 16, 20, 78, 25, 14, 58, 20);
        drawTree(720, H - 58, 135, 38, 22, 14, 24, 88, 30, 18, 68, 24);
        drawTree(900, H - 52, 115, 42, 26, 15, 22, 82, 28, 16, 62, 22);

        // Rayos de luna
        for (let i = 0; i < 8; i++) {
            let rx = W * 0.03 + i * W * 0.13 + Math.sin(i * 1.7) * 15;
            let a = 0.08 + Math.sin(animTime * 0.7 + i * 1.3) * 0.06;
            let rw = 3 + (i % 3) * 2;
            let g = offCtx.createLinearGradient(rx, 0, rx + rw, 0);
            g.addColorStop(0, rgb(180, 220, 190, a));
            g.addColorStop(1, rgb(180, 220, 190, 0));
            offCtx.fillStyle = g;
            offCtx.fillRect(rx, 0, rw, H);
        }

        // Niebla (3 capas)
        for (let layer = 0; layer < 3; layer++) {
            let ly = H * (2 / 3 + layer * 0.08);
            let lh = H * (0.33 - layer * 0.08);
            let g = offCtx.createLinearGradient(0, ly, 0, ly + lh);
            let a = 0.25 - layer * 0.07;
            g.addColorStop(0, rgb(40, 80, 50, a));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            offCtx.fillStyle = g;
            offCtx.fillRect(0, ly, W, lh);
        }

        // Bruma partículas
        for (let i = 0; i < 24; i++) {
            let px = (Math.sin(animTime * 0.25 + i * 2.5) * 0.5 + 0.5) * W * 1.2 - W * 0.1;
            let py = H * 0.5 + (Math.cos(animTime * 0.18 + i * 3.3) * 0.5 + 0.5) * H * 0.4;
            let a = 0.1 + Math.sin(animTime * 0.5 + i * 1.7) * 0.07;
            fillCircle(px, py, 3 + Math.sin(animTime * 0.4 + i * 2.1) * 1.5, rgb(120, 200, 140, a));
        }

        // Hongos bioluminiscentes
        let mushrooms = [[95, 380], [220, 410], [460, 390], [610, 420], [800, 395], [350, 430]];
        for (let [hx, hy] of mushrooms) {
            let a = 0.25 + Math.sin(animTime * 1.8 + hx * 0.05) * 0.18;
            fillCircle(hx, hy, 3, rgb(200, 120, 60, a));
            fillCircle(hx + 3, hy - 2, 2, rgb(230, 180, 140, a * 0.8));
            fillCircle(hx, hy, 8, rgb(200, 120, 60, a * 0.2));
        }

        // Hojas cayendo
        for (let i = 0; i < 8; i++) {
            let lx = (Math.sin(animTime * 1.2 + i * 2.3) * 0.5 + 0.5) * W;
            let ly = (animTime * 25 + i * 40) % H;
            let lw = 2 + Math.sin(animTime * 3 + i * 1.5) * 1;
            fillCircle(lx, ly, lw, rgb(40, 120, 35, 0.2));
            fillCircle(lx + 2, ly + 1, lw * 0.5, rgb(50, 140, 45, 0.15));
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  CUEVA — estalactitas, estalagmitas, cristales, agua, sombras
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawBgCave() {
        bgGrad([2, 2, 6], [6, 4, 3]);
        let g1 = offCtx.createLinearGradient(0, 0, 0, H);
        g1.addColorStop(0, 'rgba(8,8,20,0.35)');
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = g1;
        offCtx.fillRect(0, 0, W, H);
        let g2 = offCtx.createLinearGradient(0, H / 4, 0, H / 2);
        g2.addColorStop(0, 'rgba(15,15,35,0.25)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = g2;
        offCtx.fillRect(0, H / 4, W, H / 4);

        // Techo rocoso y resplandor de la abertura
        for (let i = 0; i < 16; i++) fillCircle(i * 56, -8 + (i % 3) * 8, 30, rgb(12, 10, 14, 0.75));
        drawRadialGlow(W * 0.5, H * 0.42, 150, 40, 80, 140, 0.18);
        for (let i = 0; i < 10; i++) fillCircle(i * 90 + 20, H * 0.42 + Math.sin(i) * 16, 24, rgb(30, 30, 34, 0.18));

        // Estalactitas
        let stalactites = [[30, 50], [80, 70], [140, 45], [210, 80], [280, 55],
            [350, 65], [420, 40], [490, 90], [560, 50], [630, 75],
            [700, 55], [770, 85], [840, 45], [910, 60]];
        for (let [sx, len] of stalactites)
            drawStalactite(sx, 0, len, 50, 45, 40, 35, 30, 28, 25, 22, 20);

        // Estalagmitas
        let stalagmites = [[50, 25], [120, 35], [190, 20], [260, 40], [340, 30],
            [410, 22], [480, 45], [550, 28], [620, 38], [690, 25],
            [760, 42], [830, 30], [890, 20]];
        for (let [gx, glen] of stalagmites)
            drawTriangle(gx, H, gx - 4, H - glen, gx + 4, H - glen, 35, 30, 28, 0.5);

        // Cristales multicolor
        let gems = [[60, 140, 0], [170, 250, 1], [300, 380, 0], [450, 200, 2],
            [540, 350, 1], [660, 120, 0], [750, 280, 2], [840, 390, 1],
            [200, 360, 2], [500, 120, 1]];
        for (let [cx, cy, hue] of gems) {
            let a = 0.45 + Math.sin(animTime * 1.8 + cx * 0.08) * 0.3;
            let sz = 2.5 + Math.sin(animTime * 2.2 + cy * 0.06) * 1.2;
            let col = hue === 1 ? [40, 200, 180] : hue === 2 ? [200, 80, 220] : [60, 140, 230];
            fillCircle(cx, cy, Math.max(sz, 0.5), rgb(col[0], col[1], col[2], a));
            fillCircle(cx, cy, sz * 2.5, rgb(col[0], col[1], col[2], a * 0.25));
            fillCircle(cx, cy, sz * 0.4, rgb(220, 240, 255, a * 0.6));
        }

        // Agua con reflejos
        let wg = offCtx.createLinearGradient(0, H - 40, 0, H);
        wg.addColorStop(0, 'rgba(5,10,30,0.7)');
        wg.addColorStop(1, 'rgba(3,6,20,0.5)');
        offCtx.fillStyle = wg;
        offCtx.fillRect(0, H - 40, W, 40);
        for (let i = 0; i < 12; i++) {
            let rx = (Math.sin(animTime * 0.3 + i * 2.5) * 0.5 + 0.5) * W;
            let ry = H - 15 + Math.sin(animTime * 1.5 + i * 1.8) * 5;
            let a = 0.1 + Math.sin(animTime * 2 + i * 3.1) * 0.08;
            fillCircle(rx, ry, 2, rgb(60, 140, 200, a));
        }

        // Sombra inferior
        let sg = offCtx.createLinearGradient(0, H / 2, 0, H);
        sg.addColorStop(0, 'rgba(0,0,0,0.2)');
        sg.addColorStop(1, 'rgba(0,0,0,0.7)');
        offCtx.fillStyle = sg;
        offCtx.fillRect(0, H / 2, W, H / 2);
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  RUINAS — atardecer, columnas, polvo, luciérnagas
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawBgRuins() {
        bgGrad([28, 20, 14], [45, 30, 16]);
        let g1 = offCtx.createLinearGradient(0, 0, 0, H);
        g1.addColorStop(0, 'rgba(70,50,25,0.3)');
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = g1;
        offCtx.fillRect(0, 0, W, H);

        // Pirámide/templo lejano entre brumas
        drawMountainRidge(H - 74, 46, [72, 50, 30], animTime * 2, 5);
        drawTriangle(W / 2, H * 0.30, W * 0.36, H - 40, W * 0.64, H - 40, 74, 50, 34, 0.42);
        drawTriangle(W / 2, H * 0.33, W * 0.42, H - 40, W * 0.58, H - 40, 96, 66, 42, 0.35);

        // Sol poniente
        offCtx.fillStyle = rgb(240, 180, 60, 0.08);
        fillCircle(W / 2, 30, 100, rgb(240, 180, 60, 0.08));
        fillCircle(W / 2, 35, 60, rgb(255, 200, 80, 0.12));
        fillCircle(W / 2, 40, 30, rgb(255, 220, 100, 0.18));
        fillCircle(W / 2, 42, 18, rgb(255, 200, 70, 0.7));
        fillCircle(W / 2, 42, 14, rgb(255, 220, 120, 0.6));

        // Nubes
        for (let i = 0; i < 6; i++) {
            let nx = (Math.sin(i * 1.3 + animTime * 0.02) * 0.5 + 0.5) * W * 0.8 + W * 0.1;
            let ny = 20 + i * 12;
            fillCircle(nx, ny, 18 + i * 2, rgb(200, 120, 60, 0.1));
            fillCircle(nx + 20, ny + 5, 14 + i, rgb(210, 140, 70, 0.08));
        }

        // Columnas en pie
        drawColumn(120, H - 30, 130, 55, 45, 35, 35, 28, 22, false);
        drawColumn(280, H - 25, 110, 50, 40, 32, 32, 26, 20, false);
        drawColumn(680, H - 28, 120, 55, 45, 35, 35, 28, 22, false);
        drawColumn(850, H - 22, 100, 50, 40, 32, 32, 26, 20, false);

        // Columnas caídas
        drawColumn(350, H - 18, 80, 45, 38, 30, 30, 25, 20, true);
        drawColumn(550, H - 15, 70, 45, 38, 30, 30, 25, 20, true);

        // Bloques
        fillRect(180, H - 16, 25, 16, 60, 50, 40, 0.6);
        fillRect(750, H - 14, 30, 14, 55, 45, 35, 0.6);
        fillRect(440, H - 12, 20, 12, 50, 40, 32, 0.6);

        // Hierba
        for (let i = 0; i < 30; i++) {
            let gx = Math.sin(i * 1.7) * W * 0.45 + W * 0.05 + i * W * 0.03;
            let gh = 5 + (i % 5) * 3;
            fillRect(gx, H - 6 - gh * 2, 2, gh, 40, 85, 35, 0.45);
            fillRect(gx + 3, H - 6 - gh * 2 + gh / 2, 1, gh / 2, 55, 105, 45, 0.35);
        }

        // Polvo dorado
        for (let i = 0; i < 20; i++) {
            let px = (Math.sin(animTime * 0.35 + i * 1.7) * 0.5 + 0.5) * W;
            let py = (Math.cos(animTime * 0.28 + i * 2.9) * 0.5 + 0.5) * H * 0.5 + H * 0.15;
            let a = 0.1 + Math.sin(animTime * 0.8 + i * 2.3) * 0.08;
            fillCircle(px, py, 1.5 + Math.sin(animTime * 0.5 + i * 1.5) * 0.5, rgb(220, 190, 130, a));
        }

        // Luciérnagas doradas
        for (let i = 0; i < 10; i++) {
            let px = W * 0.1 + (Math.sin(animTime * 0.5 + i * 2.5) * 0.5 + 0.5) * W * 0.8;
            let py = H * 0.35 + (Math.cos(animTime * 0.45 + i * 3.1) * 0.5 + 0.5) * H * 0.5;
            let a = 0.2 + Math.sin(animTime * 1.8 + i * 2.7) * 0.15;
            fillCircle(px, py, 2, rgb(255, 210, 80, a));
            fillCircle(px, py, 4, rgb(255, 210, 80, a * 0.25));
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  DELTA — pantano, agua, árboles retorcidos, juncos, niebla, fuegos fatuos
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawBgDelta() {
        bgGrad([16, 10, 28], [10, 18, 14]);
        let g1 = offCtx.createLinearGradient(0, 0, 0, H / 2);
        g1.addColorStop(0, 'rgba(25,18,38,0.3)');
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = g1;
        offCtx.fillRect(0, 0, W, H / 2);

        // Estrellas tenues y línea de árboles lejana
        for (let i = 0; i < 34; i++) {
            let sx = (i * 137.5) % W;
            let sy = (i * 53) % 120;
            fillCircle(sx, sy, 1, rgb(220, 240, 230, 0.18 + Math.sin(animTime * 1.4 + i) * 0.14));
        }
        for (let i = 0; i < 13; i++) fillCircle(i * 70, H - 112 + Math.sin(i * 1.3) * 10, 38, rgb(10, 22, 18, 0.5));

        // Luna brumosa
        let mx = W - 100, my = 50;
        fillCircle(mx, my, 22, rgb(200, 210, 190, 0.3));
        fillCircle(mx, my, 16, rgb(220, 230, 210, 0.4));
        fillCircle(mx, my, 30, rgb(200, 210, 190, 0.08));

        // Árboles retorcidos
        drawSwampTree(60, H - 40, 110, 25, 18, 12, 15, 35, 20);
        drawSwampTree(180, H - 35, 95, 22, 16, 10, 12, 30, 18);
        drawSwampTree(350, H - 45, 130, 28, 20, 14, 18, 38, 22);
        drawSwampTree(520, H - 30, 85, 22, 16, 10, 12, 30, 18);
        drawSwampTree(700, H - 42, 120, 26, 18, 12, 16, 36, 20);
        drawSwampTree(880, H - 32, 90, 24, 17, 11, 14, 32, 19);

        // Juncos
        let reeds = [[40, 30], [90, 25], [150, 35], [230, 28], [290, 32],
            [410, 28], [470, 35], [560, 25], [620, 30], [670, 22],
            [760, 32], [820, 28], [910, 25], [940, 30]];
        for (let [rx, rl] of reeds) {
            fillRect(rx, H - 10 - rl, 2, rl, 45, 65, 35, 0.6);
            fillCircle(rx + 1, H - 10 - rl, 3, rgb(80, 60, 30, 0.7));
            fillRect(rx + 3, H - 5 - (rl - 5), 2, rl - 5, 35, 55, 28, 0.5);
            fillCircle(rx + 4, H - 5 - (rl - 5), 2.5, rgb(70, 50, 25, 0.6));
        }

        // Superficie agua
        let wg = offCtx.createLinearGradient(0, H - 40, 0, H);
        wg.addColorStop(0, 'rgba(8,25,20,0.75)');
        wg.addColorStop(1, 'rgba(5,18,14,0.6)');
        offCtx.fillStyle = wg;
        offCtx.fillRect(0, H - 40, W, 40);

        // Reflejos agua
        for (let i = 0; i < 16; i++) {
            let rx = (Math.sin(animTime * 0.25 + i * 2.1) * 0.5 + 0.5) * W;
            let ry = H - 18 + Math.sin(animTime * 1.2 + i * 1.5) * 8;
            let a = 0.07 + Math.sin(animTime * 1.8 + i * 2.5) * 0.06;
            fillCircle(rx, ry, 2, rgb(100, 160, 140, a));
            fillCircle(rx + 4, ry + 2, 1.5, rgb(120, 180, 160, a * 0.5));
        }

        // Reflejos luna
        for (let i = 0; i < 5; i++) {
            let rx = mx + Math.sin(animTime * 0.5 + i * 1.3) * 15;
            let ry = H - 25 + i * 6;
            let a = 0.15 - i * 0.025;
            if (a > 0) fillCircle(rx, ry, 3 - i * 0.4, rgb(200, 220, 190, a));
        }

        // Fuegos fatuos
        for (let i = 0; i < 12; i++) {
            let px = W * 0.05 + (Math.sin(animTime * 0.4 + i * 2.8) * 0.5 + 0.5) * W * 0.9;
            let py = H * 0.25 + (Math.cos(animTime * 0.35 + i * 3.4) * 0.5 + 0.5) * H * 0.5;
            let sz = 2 + Math.sin(animTime * 2.5 + i * 3.7) * 1;
            let a = 0.25 + Math.sin(animTime * 2 + i * 2.3) * 0.18;
            let c = i % 3 === 0 ? [80, 200, 180] : i % 3 === 1 ? [180, 220, 80] : [140, 200, 220];
            fillCircle(px, py, Math.max(sz, 0.5), rgb(c[0], c[1], c[2], a));
            fillCircle(px, py, sz * 3, rgb(c[0], c[1], c[2], a * 0.25));
        }

        // Niebla baja (2 capas)
        let fg1 = offCtx.createLinearGradient(0, H * 3 / 5, 0, H);
        fg1.addColorStop(0, 'rgba(60,80,75,0.15)');
        fg1.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = fg1;
        offCtx.fillRect(0, H * 3 / 5, W, H * 2 / 5);

        let fg2 = offCtx.createLinearGradient(0, H * 4 / 5, 0, H);
        fg2.addColorStop(0, 'rgba(40,60,55,0.25)');
        fg2.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = fg2;
        offCtx.fillRect(0, H * 4 / 5, W, H / 5);

        // Bruma
        for (let i = 0; i < 20; i++) {
            let px = (Math.sin(animTime * 0.15 + i * 2.2) * 0.5 + 0.5) * W * 1.3 - W * 0.15;
            let py = H * 0.4 + (Math.cos(animTime * 0.12 + i * 3.6) * 0.5 + 0.5) * H * 0.4;
            let a = 0.05 + Math.sin(animTime * 0.4 + i * 1.9) * 0.04;
            fillCircle(px, py, 4 + Math.sin(animTime * 0.3 + i * 2.5) * 2, rgb(100, 140, 130, a));
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  MAZMORRA — piedra oscura, lava, rejas, cadenas, fuego
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawBgDungeon() {
        bgGrad([4, 1, 8], [10, 2, 5]);
        let g1 = offCtx.createLinearGradient(0, 0, 0, H);
        g1.addColorStop(0, 'rgba(20,3,15,0.35)');
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = g1;
        offCtx.fillRect(0, 0, W, H);

        // Resplandor rojo
        let rg = offCtx.createLinearGradient(0, H / 2, 0, H);
        rg.addColorStop(0, 'rgba(180,30,10,0.2)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = rg;
        offCtx.fillRect(0, H / 2, W, H / 2);

        let rg2 = offCtx.createLinearGradient(0, H * 3 / 4, 0, H);
        rg2.addColorStop(0, 'rgba(220,40,15,0.12)');
        rg2.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = rg2;
        offCtx.fillRect(0, H * 3 / 4, W, H / 4);

        // Muro de ladrillos de piedra
        for (let by = 20; by < H - 70; by += 22) {
            for (let bx = (Math.floor(by / 22) % 2) * 24 - 24; bx < W; bx += 48) {
                fillRect(bx + 1, by + 1, 45, 19, 30, 22, 38, 0.35);
                fillRect(bx + 1, by + 1, 45, 1, 58, 46, 64, 0.22);
                fillRect(bx + 1, by + 19, 45, 1, 10, 6, 14, 0.3);
            }
        }

        // Pilares
        for (let i = 0; i < 5; i++) {
            let px = 40 + i * W / 4 + 30;
            fillRect(px, 0, 16, H, 20, 15, 25, 0.6);
            fillRect(px + 2, 0, 3, H, 30, 22, 35, 0.4);
            fillRect(px + 11, 0, 3, H, 12, 8, 16, 0.5);
        }

        // Rejas
        for (let i = 0; i < 14; i++) {
            let bx = 80 + i * 60;
            fillRect(bx, H / 4, 3, H / 2, 60, 50, 60, 0.5);
            fillRect(bx + 1, H / 4 + 2, 1, H / 2 - 4, 90, 80, 90, 0.3);
        }
        fillRect(60, H / 3, W - 120, 4, 55, 45, 55, 0.5);
        fillRect(60, H / 2, W - 120, 4, 55, 45, 55, 0.5);

        // Llamas
        for (let i = 0; i < 7; i++) {
            let fx = W * 0.06 + i * W * 0.15 + Math.sin(animTime * 3.5 + i * 2) * 18;
            let fy = H - 12 + Math.sin(animTime * 5 + i * 2.5) * 6;

            fillCircle(fx, H - 5, 20 + Math.sin(animTime * 2 + i * 1.2) * 5, rgb(255, 60, 10, 0.12));
            fillCircle(fx, fy, 14 + Math.sin(animTime * 4 + i * 1.5) * 4, rgb(200, 60, 15, 0.35));
            fillCircle(fx, fy - 4, 9 + Math.sin(animTime * 4.5 + i * 1.8) * 3, rgb(255, 140, 30, 0.3));
            fillCircle(fx, fy - 8, 5 + Math.sin(animTime * 5 + i * 2) * 2, rgb(255, 210, 60, 0.25));
            fillCircle(fx, fy - 11, 2 + Math.sin(animTime * 5.5 + i * 2.2) * 1, rgb(255, 250, 220, 0.2));
        }

        // Ascuas
        for (let i = 0; i < 15; i++) {
            let sx = (Math.sin(animTime * 2 + i * 1.3) * 0.5 + 0.5) * W;
            let sy = H - 30 - (animTime * 35 + i * 20) % (H * 0.6);
            let a = 0.3 - ((H - sy) / H) * 0.2;
            if (a > 0) fillCircle(sx, sy, 1.5 + Math.sin(animTime * 3 + i * 2.5) * 0.5, rgb(255, 150, 30, a));
        }

        // Cadenas
        for (let i = 0; i < 4; i++) {
            let cx = 100 + i * (W - 200) / 3;
            for (let j = 0; j < 8; j++) {
                let cy = 40 + j * 18;
                let sway = Math.sin(animTime * 1.5 + i * 1.7 + j * 0.5) * 4;
                fillRect(cx + sway, cy, 2, 8, 60, 55, 60, 0.4);
                fillRect(cx + sway + 3, cy + 2, 3, 4, 45, 40, 45, 0.3);
            }
        }

        // Techo opresivo y esquinas
        let tg = offCtx.createLinearGradient(0, 0, 0, H / 3);
        tg.addColorStop(0, 'rgba(0,0,0,0.75)');
        tg.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = tg;
        offCtx.fillRect(0, 0, W, H / 3);

        let cgL = offCtx.createLinearGradient(0, 0, 60, 0);
        cgL.addColorStop(0, 'rgba(0,0,0,0.4)');
        cgL.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = cgL;
        offCtx.fillRect(0, 0, 60, H);

        let cgR = offCtx.createLinearGradient(W - 60, 0, W, 0);
        cgR.addColorStop(0, 'rgba(0,0,0,0)');
        cgR.addColorStop(1, 'rgba(0,0,0,0.4)');
        offCtx.fillStyle = cgR;
        offCtx.fillRect(W - 60, 0, 60, H);
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  TRAVEL ANIMATION — sprite transition between locations
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawTravelAnimation() {
        let p = Math.min(travelState.progress, 1);
        let cx = W / 2, cy = H / 2;

        // Fondo oscuro con túnel de estrellas en perspectiva
        let bgG = offCtx.createLinearGradient(0, 0, 0, H);
        bgG.addColorStop(0, '#080a16');
        bgG.addColorStop(1, '#101226');
        offCtx.fillStyle = bgG;
        offCtx.fillRect(0, 0, W, H);
        drawRadialGlow(cx, cy, 280, 120, 150, 255, 0.10);
        for (let i = 0; i < 44; i++) {
            let ang = i * 2.399963;
            let dist = (animTime * (110 + (i % 5) * 42) + i * 47) % 380;
            let stx = cx + Math.cos(ang) * dist * 1.5;
            let sty = cy + Math.sin(ang) * dist * 0.85;
            let sa = Math.max(0, 0.55 - dist / 760);
            fillRect(stx, sty, 2, 2, 180, 210, 255, sa);
        }

        // Posiciones animadas
        let fromX, fromY, fromW, fromH, fromAlpha;
        let toX, toY, toW, toH, toAlpha;

        let sw = 160, sh = 80; // sprite display size

        if (p < 0.5) {
            // Fase 1 (0-0.5): origen visible, destino apareciendo
            let phase = p / 0.5;
            fromX = cx - sw / 2 - 100 - phase * 60;
            fromY = cy - sh / 2;
            fromW = sw * (1 - phase * 0.2);
            fromH = sh * (1 - phase * 0.2);
            fromAlpha = 1 - phase * 0.5;
            toX = cx + 40 - (1 - phase) * 100;
            toY = cy - sh / 2 + (1 - phase) * 20;
            toW = sw * (0.5 + phase * 0.5);
            toH = sh * (0.5 + phase * 0.5);
            toAlpha = phase * 0.7;
        } else {
            // Fase 2 (0.5-1): origen desaparece, destino se centra
            let phase = (p - 0.5) / 0.5;
            fromX = cx - sw / 2 - 160 - phase * 50;
            fromY = cy - sh / 2 + phase * 15;
            fromW = sw * 0.8 * (1 - phase * 0.7);
            fromH = sh * 0.8 * (1 - phase * 0.7);
            fromAlpha = 0.5 * (1 - phase);
            toX = cx - sw / 2 + phase * 50;
            toY = cy - sh / 2;
            toW = sw;
            toH = sh;
            toAlpha = 0.7 + phase * 0.3;
        }

        // Sprite origen
        if (fromAlpha > 0 && state.playerSprite) {
            offCtx.globalAlpha = fromAlpha;
            drawSprite(state.playerSprite, fromX, fromY, fromW, fromH);
            offCtx.globalAlpha = 1;
        }

        // Sprite destino (location sprite from state)
        if (toAlpha > 0 && state.locationSprite) {
            offCtx.globalAlpha = toAlpha;
            drawSprite(state.locationSprite, toX, toY, toW, toH);
            offCtx.globalAlpha = 1;
        }

        // Línea separadora animada
        let lineY = cy + 50;
        let lineW = 200 + Math.sin(p * Math.PI) * 100;
        let lineA = 0.3 + Math.sin(p * Math.PI) * 0.3;
        offCtx.fillStyle = rgb(255, 200, 50, lineA);
        offCtx.fillRect(cx - lineW / 2, lineY, lineW, 2);

        // Nombre destino
        let textAlpha = Math.min((p - 0.3) * 3, 1);
        if (textAlpha > 0 && state.locationName) {
            let ty = lineY + 16;
            let glow = 0.8 + Math.sin(animTime * 4 + p * 2) * 0.2;
            offCtx.fillStyle = rgb(255, 220, 50, textAlpha * glow);
            offCtx.font = 'bold 20px monospace';
            offCtx.textAlign = 'center';
            offCtx.fillText(state.locationName, cx, ty);
            let nw = offCtx.measureText(state.locationName).width;
            offCtx.fillStyle = rgb(255, 220, 50, textAlpha * glow * 0.85);
            offCtx.fillRect(cx - nw / 2 - 18, ty - 9, 6, 6);
            offCtx.fillRect(cx + nw / 2 + 12, ty - 9, 6, 6);
        }

        // Partículas brillantes
        for (let i = 0; i < 8; i++) {
            let px = cx + Math.sin(animTime * 3 + i * 1.5 + p * 2) * 80 * (1 + p);
            let py = cy + Math.cos(animTime * 2.5 + i * 2.1 + p * 1.5) * 60 * (1 + p);
            let pa = 0.3 + Math.sin(animTime * 4 + i * 2) * 0.2;
            fillCircle(px, py, 2 + i % 2, rgb(255, 220, 100, pa * 0.8));
        }
    }

    //  Helpers 
    function drawTitle() {
        let cx = W / 2;

        // Resplandor central y polvo dorado flotante
        drawRadialGlow(cx, 240, 330, 255, 200, 80, 0.12 + Math.sin(animTime * 1.5) * 0.03);
        for (let i = 0; i < 24; i++) {
            let px = ((i * 131 + 17) % W) + Math.sin(animTime * 0.5 + i) * 12;
            let py = ((i * 71 + 26) % (H - 190)) + Math.cos(animTime * 0.6 + i * 1.3) * 8;
            let a = 0.18 + Math.sin(animTime * 1.8 + i * 2.1) * 0.16;
            if (a > 0) fillRect(px, py, 2, 2, 255, 226, 150, a);
        }

        // Título con degradado, sombra y contorno
        offCtx.textAlign = 'center';
        offCtx.font = 'bold 52px monospace';
        offCtx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        offCtx.fillText('TEXTRPG', cx + 4, 112 + 4);
        let tg = offCtx.createLinearGradient(0, 66, 0, 114);
        tg.addColorStop(0, '#fff6c2');
        tg.addColorStop(0.45, '#ffd440');
        tg.addColorStop(1, '#a86a12');
        offCtx.fillStyle = tg;
        offCtx.fillText('TEXTRPG', cx, 112);
        offCtx.lineWidth = 1;
        offCtx.strokeStyle = 'rgba(50, 26, 8, 0.75)';
        offCtx.strokeText('TEXTRPG', cx, 112);

        // Adorno bajo el título
        offCtx.fillStyle = rgb(255, 210, 90, 0.45);
        offCtx.fillRect(cx - 150, 132, 300, 1);
        offCtx.fillStyle = rgb(255, 232, 156, 0.85);
        offCtx.fillRect(cx - 44, 131, 88, 2);
        drawTriangle(cx, 124, cx - 9, 134, cx + 9, 134, 255, 220, 110, 0.9);

        offCtx.font = '15px monospace';
        offCtx.fillStyle = rgb(184, 194, 222);
        offCtx.fillText(L('RPG de Texto Premium', 'Premium Text RPG'), cx, 158);

        // Personajes sobre pedestales de luz
        let heroes = state.titleSprites && state.titleSprites.length ? state.titleSprites : (state.playerSprite ? [state.playerSprite] : []);
        if (heroes.length) {
            let gap = heroes.length === 3 ? 150 : 96;
            let startX = cx - gap * (heroes.length - 1) / 2;
            for (let i = 0; i < heroes.length; i++) {
                let hx = startX + i * gap;
                let bob = Math.sin(animTime * 2 + i * 1.4) * 4;
                drawRadialGlow(hx, 300, 86, 255, 200, 110, 0.14 + Math.sin(animTime * 2 + i) * 0.03);
                drawShadow(hx, 334, 42, 9, 0.4);
                offCtx.fillStyle = rgb(255, 214, 140, 0.08);
                offCtx.beginPath();
                offCtx.ellipse(hx, 332, 54, 12, 0, 0, Math.PI * 2);
                offCtx.fill();
                drawSprite(heroes[i], hx - 56, 214 + bob, 112, 112);
            }
        }
        if (state.enemySprite && !heroes.length) {
            drawSprite(state.enemySprite, cx - 34, 220, 68, 68);
        }

        // Chispas ascendentes
        for (let i = 0; i < 14; i++) {
            let t = (animTime * (0.18 + (i % 3) * 0.05) + i * 0.21) % 1;
            let sx = cx - 190 + ((i * 127) % 380) + Math.sin(animTime * 2 + i) * 8;
            let sy = 356 - t * 210;
            fillRect(sx, sy, 2, 2, 255, 226, 140, (1 - t) * 0.55);
        }

        let pulse = 0.6 + Math.sin(animTime * 3) * 0.35;
        offCtx.font = '14px monospace';
        offCtx.textAlign = 'center';
        textShadow(L('Pulsa ENTER o haz clic para comenzar', 'Press ENTER or click to begin'), cx, 398, rgb(200, 212, 240, pulse));
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  SELECCIÓN DE CLASE (escena animada; orden: Guerrero, Mago, Pícaro)
    // ═══════════════════════════════════════════════════════════════════════════════
    const CLASS_TINTS = [
        [214, 122, 78],
        [110, 132, 236],
        [92, 196, 104]
    ];
    const CLASS_LABELS_ES = ['GUERRERO', 'MAGO', 'PÍCARO'];
    const CLASS_LABELS_EN = ['WARRIOR', 'MAGE', 'ROGUE'];

    function drawSlashFx(cx, cy, power, tint) {
        if (power <= 0.02) return;
        const spread = 1.05;
        const base = -0.65 + (1 - power) * 0.45;
        const r = 44 + power * 14;
        offCtx.save();
        offCtx.translate(cx, cy);
        let grad = offCtx.createLinearGradient(0, -r, r, r * 0.4);
        grad.addColorStop(0, rgb(255, 255, 255, 0));
        grad.addColorStop(0.45, rgb(255, 250, 220, 0.85 * power));
        grad.addColorStop(1, rgb(tint[0], tint[1], tint[2], 0.9 * power));
        offCtx.strokeStyle = grad;
        offCtx.lineCap = 'round';
        offCtx.lineWidth = 2 + power * 6;
        offCtx.beginPath();
        offCtx.arc(0, 0, r, base, base + spread, false);
        offCtx.stroke();
        offCtx.lineWidth = 1.2;
        offCtx.strokeStyle = rgb(255, 255, 255, 0.75 * power);
        offCtx.beginPath();
        offCtx.arc(0, 0, r - 7, base + 0.12, base + spread - 0.12, false);
        offCtx.stroke();
        for (let i = 0; i < 7; i++) {
            const ang = base + spread * (i / 6);
            const rr = r + 4 + ((i * 13) % 9) * power;
            fillRect(Math.cos(ang) * rr, Math.sin(ang) * rr, 2, 2, 255, 236, 170, 0.8 * power);
        }
        offCtx.restore();
    }

    function drawCharacterSelect() {
        let cx = W / 2;
        // Gran sala de piedra con pilares y luz de antorcha
        let bg = offCtx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0b1024');
        bg.addColorStop(0.5, '#151d38');
        bg.addColorStop(1, '#080b16');
        offCtx.fillStyle = bg;
        offCtx.fillRect(0, 0, W, H);

        for (let i = 0; i < 5; i++) {
            let px = 16 + i * 176;
            let pg = offCtx.createLinearGradient(px, 0, px + 44, 0);
            pg.addColorStop(0, 'rgba(16, 22, 44, 0.85)');
            pg.addColorStop(0.5, 'rgba(74, 92, 140, 0.35)');
            pg.addColorStop(1, 'rgba(14, 18, 38, 0.9)');
            offCtx.fillStyle = pg;
            offCtx.fillRect(px, 0, 44, 330);
            fillRect(px - 6, 0, 56, 16, 8, 12, 24, 0.65);
            fillRect(px - 6, 314, 56, 16, 8, 12, 24, 0.55);
        }

        // Suelo de losas
        let fl = offCtx.createLinearGradient(0, 300, 0, H);
        fl.addColorStop(0, 'rgba(26, 34, 58, 0.85)');
        fl.addColorStop(1, 'rgba(6, 8, 16, 0.96)');
        offCtx.fillStyle = fl;
        offCtx.fillRect(0, 300, W, H - 300);
        for (let i = 0; i < 8; i++) {
            fillRect(24 + i * 96, 318 + (i % 2) * 14, 76, 4, 90, 110, 160, 0.12);
        }
        drawRadialGlow(110, 150, 130, 255, 170, 90, 0.10 + Math.sin(animTime * 5) * 0.015);
        drawRadialGlow(W - 110, 150, 130, 255, 170, 90, 0.10 + Math.sin(animTime * 5 + 1.4) * 0.015);

        // Encabezado
        offCtx.textAlign = 'center';
        offCtx.font = 'bold 22px monospace';
        textShadow(L('ELIGE TU HÉROE', 'CHOOSE YOUR HERO'), cx, 40, rgb(255, 224, 122));
        offCtx.font = '11px monospace';
        textShadow(L('Cada clase lucha distinto: míralas en acción', 'Each class fights differently: see them in action'), cx, 60, rgb(176, 190, 222));

        let heroes = state.titleSprites && state.titleSprites.length ? state.titleSprites : [];
        for (let i = 0; i < heroes.length && i < 3; i++) {
            let hx = heroes.length === 3 ? 168 + i * 232 : cx - 96 * (heroes.length - 1) / 2 + i * 192;
            let tint = CLASS_TINTS[i % 3];
            let name = L(CLASS_LABELS_ES[i % 3], CLASS_LABELS_EN[i % 3]);
            let cycle = (animTime * 0.42 + i * 0.33) % 1;
            let strike = cycle < 0.22 ? Math.sin((cycle / 0.22) * Math.PI) : 0;
            let bob = Math.sin(animTime * 2 + i * 1.4) * 4;
            let lunge = strike * 14;
            let baseY = 176;

            // Haz de luz cenital
            let beam = offCtx.createLinearGradient(hx, 0, hx, 330);
            beam.addColorStop(0, rgb(tint[0], tint[1], tint[2], 0));
            beam.addColorStop(0.35, rgb(tint[0], tint[1], tint[2], 0.10 + strike * 0.12));
            beam.addColorStop(1, rgb(tint[0], tint[1], tint[2], 0.02));
            offCtx.fillStyle = beam;
            offCtx.beginPath();
            offCtx.moveTo(hx - 26, 0);
            offCtx.lineTo(hx + 26, 0);
            offCtx.lineTo(hx + 74, 350);
            offCtx.lineTo(hx - 74, 350);
            offCtx.closePath();
            offCtx.fill();

            // Plataforma y resplandor
            drawRadialGlow(hx, 316, 96, tint[0], tint[1], tint[2], 0.18 + strike * 0.14);
            drawShadow(hx + lunge * 0.6, 336, 48, 10, 0.42);
            offCtx.fillStyle = rgb(tint[0], tint[1], tint[2], 0.16);
            offCtx.beginPath();
            offCtx.ellipse(hx, 334, 62, 14, 0, 0, Math.PI * 2);
            offCtx.fill();
            offCtx.strokeStyle = rgb(255, 216, 140, 0.32 + strike * 0.35);
            offCtx.lineWidth = 1;
            offCtx.beginPath();
            offCtx.ellipse(hx, 334, 54 + strike * 6, 11 + strike, 0, 0, Math.PI * 2);
            offCtx.stroke();

            // Héroe: respiración, embestida y deformación al atacar
            offCtx.save();
            offCtx.translate(lunge, 0);
            if (strike > 0.08) {
                let st = 1 + strike * 0.05;
                offCtx.translate(hx, 244);
                offCtx.scale(st, 2 - st);
                offCtx.translate(-hx, -244);
            }
            drawSprite(heroes[i], hx - 62, baseY + bob - strike * 5, 124, 124);
            offCtx.restore();

            // Tajo épico
            drawSlashFx(hx + 52 + lunge * 1.4, 218, strike, tint);
            if (strike > 0.3) {
                drawRadialGlow(hx + 62, 224, 44, 255, 240, 200, 0.22 * strike);
            }

            // Nombre y tecla
            offCtx.font = 'bold 14px monospace';
            textShadow(name, hx, 384, rgb(Math.min(255, tint[0] + 90), Math.min(255, tint[1] + 90), Math.min(255, tint[2] + 90)));
            offCtx.font = '11px monospace';
            textShadow('[' + (i + 1) + ']', hx, 402, rgb(220, 230, 250, 0.75));
        }

        // Polvo dorado flotante
        for (let i = 0; i < 20; i++) {
            let px = ((i * 137 + 29) % W) + Math.sin(animTime * 0.6 + i) * 10;
            let py = ((i * 83 + 40) % 320) + Math.cos(animTime * 0.7 + i * 1.2) * 8;
            let a = 0.12 + Math.sin(animTime * 1.6 + i * 2) * 0.1;
            if (a > 0) fillRect(px, py, 2, 2, 255, 226, 160, a);
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  MINIATURAS ANIMADAS DE CLASE (tarjetas de creación de personaje)
    // ═══════════════════════════════════════════════════════════════════════════════
    const classPreviews = [];

    function initClassPreviews(root) {
        classPreviews.length = 0;
        let scope = root && root.querySelectorAll ? root : document;
        let nodes = scope.querySelectorAll('canvas.class-preview');
        for (let i = 0; i < nodes.length; i++) {
            let el = nodes[i];
            let idx = parseInt(el.getAttribute('data-class-preview') || '0', 10) || 0;
            let c2d = null;
            try { c2d = el.getContext('2d'); } catch (e) { c2d = null; }
            if (!c2d) continue;
            if (el.width !== 144) el.width = 144;
            if (el.height !== 144) el.height = 144;
            c2d.imageSmoothingEnabled = false;
            classPreviews.push({ canvas: el, ctx: c2d, index: idx });
        }
        renderClassPreviews();
    }

    function renderClassPreviews() {
        if (!classPreviews.length) return;
        let heroes = state && state.titleSprites && state.titleSprites.length ? state.titleSprites : null;
        for (let i = classPreviews.length - 1; i >= 0; i--) {
            let p = classPreviews[i];
            if (!p.canvas.isConnected) { classPreviews.splice(i, 1); continue; }
            let c = p.ctx;
            let size = p.canvas.width;
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.clearRect(0, 0, size, size);

            let tint = CLASS_TINTS[p.index % 3];
            let rg = c.createRadialGradient(size / 2, size * 0.62, 6, size / 2, size * 0.62, size * 0.72);
            rg.addColorStop(0, rgb(tint[0], tint[1], tint[2], 0.30));
            rg.addColorStop(0.55, rgb(tint[0], tint[1], tint[2], 0.09));
            rg.addColorStop(1, 'rgba(6, 8, 18, 0)');
            c.fillStyle = rg;
            c.fillRect(0, 0, size, size);

            let cycle = (animTime * 0.5 + p.index * 0.27) % 1;
            let strike = cycle < 0.24 ? Math.sin((cycle / 0.24) * Math.PI) : 0;
            let bob = Math.sin(animTime * 2.4 + p.index * 1.3) * 3;

            // Plataforma y sombra
            c.fillStyle = rgb(0, 0, 0, 0.4);
            c.beginPath();
            c.ellipse(size / 2, size * 0.86, size * 0.30, size * 0.06, 0, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = rgb(tint[0], tint[1], tint[2], 0.22);
            c.beginPath();
            c.ellipse(size / 2, size * 0.85, size * 0.34, size * 0.07, 0, 0, Math.PI * 2);
            c.fill();

            // Tajo (arco) detrás del héroe
            if (strike > 0.02) {
                c.save();
                c.translate(size * 0.5, size * 0.52);
                let r = size * (0.28 + strike * 0.08);
                let grad = c.createLinearGradient(-r, -r, r, r);
                grad.addColorStop(0, 'rgba(255,255,255,0)');
                grad.addColorStop(0.5, rgb(255, 250, 225, 0.9 * strike));
                grad.addColorStop(1, rgb(tint[0], tint[1], tint[2], 0.9 * strike));
                c.strokeStyle = grad;
                c.lineWidth = 1.5 + strike * 4;
                c.lineCap = 'round';
                c.beginPath();
                c.arc(0, 0, r, -0.9, 0.55, false);
                c.stroke();
                c.restore();
            }

            // Héroe
            if (heroes && heroes[p.index % heroes.length]) {
                let tmp = getSpriteCanvas(heroes[p.index % heroes.length]);
                if (tmp) {
                    let drawSize = size * (96 / 144);
                    let lunge = strike * 10;
                    c.save();
                    c.translate(size * 0.5 + lunge, size * 0.52);
                    let st = 1 + strike * 0.06;
                    c.scale(st, 2 - st);
                    c.imageSmoothingEnabled = false;
                    c.drawImage(tmp, -drawSize / 2, -drawSize / 2 - 2 + bob - strike * 4, drawSize, drawSize);
                    c.restore();
                }
            }
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  MAIN SCENE
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawMainScene() {
        let cx = W / 2;
        let breath = Math.sin(animState.breath) * 3;

        // Plataforma de luz y sombra bajo el héroe
        drawRadialGlow(120, 198, 82, 255, 208, 128, 0.11 + Math.sin(animTime * 1.4) * 0.02);
        drawShadow(120, 214, 42, 9, 0.4);
        if (state.playerSprite) {
            offCtx.fillStyle = rgb(255, 214, 140, 0.08 + Math.sin(animTime * 2) * 0.02);
            offCtx.beginPath();
            offCtx.ellipse(120, 212, 56, 13, 0, 0, Math.PI * 2);
            offCtx.fill();
            drawSprite(state.playerSprite, 60, 90 + breath, 120, 120);
        }
        // Aro de habilidad lista
        if ((state.skillUses || 0) > 0) {
            let pulse = 0.32 + Math.sin(animTime * 2.5) * 0.18;
            offCtx.strokeStyle = rgb(120, 200, 255, pulse);
            offCtx.lineWidth = 2;
            offCtx.beginPath();
            offCtx.ellipse(120, 212, 52 + Math.sin(animTime * 2.5) * 3, 11, 0, 0, Math.PI * 2);
            offCtx.stroke();
        }

        offCtx.font = 'bold 14px monospace';
        offCtx.textAlign = 'center';
        textShadow(state.playerName || '', 120, 236, rgb(255, 210, 90));

        if (state.hpBar) {
            drawHpBar(40, 244, 160, 14, state.hpBar.current, state.hpBar.max, COLORS.hpGreen);
            offCtx.fillStyle = rgb(10, 14, 24, 0.85);
            offCtx.font = 'bold 10px monospace';
            offCtx.textAlign = 'center';
            offCtx.fillText(Math.max(0, state.hpBar.current) + '/' + state.hpBar.max + ' HP', 120, 255);
        }

        // Emblema de localización en panel enmarcado
        offCtx.fillStyle = rgb(8, 10, 22, 0.58);
        offCtx.fillRect(W - 152, 14, 140, 62);
        offCtx.strokeStyle = rgb(96, 114, 152, 0.55);
        offCtx.lineWidth = 1;
        offCtx.strokeRect(W - 152.5, 14.5, 140, 62);
        if (state.locationSprite) drawSprite(state.locationSprite, W - 142, 20, 100, 50);

        offCtx.font = 'bold 14px monospace';
        offCtx.textAlign = 'left';
        textShadow(state.locationName || '', W - 148, 92, rgb(255, 210, 90));
        offCtx.font = '11px monospace';
        let desc = state.locationDesc || '';
        if (desc.length > 60) desc = desc.substring(0, 60) + '...';
        textShadow(desc, W - 148, 108, rgb(160, 170, 194));

        // Panel de estadísticas
        offCtx.fillStyle = rgb(8, 10, 22, 0.55);
        offCtx.fillRect(W - 178, 234, 170, 104);
        offCtx.strokeStyle = rgb(96, 114, 152, 0.45);
        offCtx.strokeRect(W - 178.5, 234.5, 170, 104);
        offCtx.font = '12px monospace';
        offCtx.textAlign = 'right';
        let statX = W - 14;
        textShadow('Lv.' + (state.playerLevel || 1) + ' ' + (state.playerClass || ''), statX, 252, rgb(186, 204, 238));
        textShadow('ATK:' + (state.playerAtk || 0) + ' DEF:' + (state.playerDef || 0), statX, 268, rgb(148, 160, 186));
        textShadow('EXP:' + (state.playerExp || 0) + '/' + (state.playerExpNext || 0), statX, 284, rgb(148, 160, 186));
        textShadow(L('Oro:', 'Gold:') + (state.playerGold || 0), statX, 300, rgb(255, 214, 96));
        offCtx.font = '10px monospace';
        let seedLabel = L('Semilla: ', 'Seed: ') + (state.seed || 0);
        if (state.isDaily) {
            textShadow(seedLabel, statX - 10, 316, rgb(124, 136, 162));
            drawIcon('target', statX - 4, 313, 10, 124, 136, 162, 0.95);
        } else {
            textShadow(seedLabel, statX, 316, rgb(124, 136, 162));
        }
        if (state.isInDungeon) {
            textShadow(L('Antorcha: ', 'Torch: ') + (state.dungeonTorch || 0) + ' · ' + (state.dungeonRoom || ''), statX, 330, rgb(255, 170, 100));
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  COMBAT
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawCombat() {
        let atkP = animState.atk > 0 ? Math.sin(animState.atk / 0.3 * Math.PI) : 0;
        let aOff = atkP * 30;
        let hOff = animState.hit > 0 ? Math.sin(animState.hit / 0.5 * Math.PI * 1.5) * 15 : 0;
        let hitP = animState.hit > 0 ? Math.sin(animState.hit / 0.5 * Math.PI) : 0;
        let pHitP = animState.hitPlayer > 0 ? Math.sin(animState.hitPlayer / 0.5 * Math.PI) : 0;
        let breath = Math.sin(animState.breath) * 3;

        let px = 120, py = 80;
        let ex = 580, ey = 80;

        // Suelo de arena con perspectiva, losas y runas tenues
        let floor = offCtx.createLinearGradient(0, 192, 0, H - 110);
        floor.addColorStop(0, 'rgba(10, 12, 24, 0)');
        floor.addColorStop(0.35, 'rgba(22, 26, 44, 0.5)');
        floor.addColorStop(1, 'rgba(6, 8, 16, 0.85)');
        offCtx.fillStyle = floor;
        offCtx.fillRect(0, 192, W, H - 302);
        for (let i = 0; i < 9; i++) {
            let lx = 18 + i * 92;
            let ly = 348 + (i % 2) * 16;
            fillRect(lx, ly, 72, 5, 64, 76, 108, 0.10);
            fillRect(lx + 4, ly + 9, 58, 3, 64, 76, 108, 0.06);
        }
        for (let i = 0; i < 6; i++) {
            let rx = 66 + i * 132;
            let ra = 0.10 + Math.sin(animTime * 1.6 + i) * 0.05;
            fillRect(rx, 300, 16, 2, 120, 190, 255, ra);
            fillRect(rx + 7, 293, 2, 16, 120, 190, 255, ra);
        }

        // Aro de habilidad lista (jugador)
        if ((state.skillUses || 0) > 0) {
            let pulse = 0.3 + Math.sin(animTime * 2.5) * 0.18;
            offCtx.strokeStyle = rgb(120, 200, 255, pulse);
            offCtx.lineWidth = 2;
            offCtx.beginPath();
            offCtx.ellipse(px, 214, 52 + Math.sin(animTime * 2.5) * 3, 11, 0, 0, Math.PI * 2);
            offCtx.stroke();
        }

        // Sombra y plataforma de luz del jugador
        drawShadow(px, 214, 44, 9, 0.42);
        drawRadialGlow(px, 184, 80, 255, 210, 130, 0.08);
        offCtx.fillStyle = rgb(255, 214, 140, 0.06);
        offCtx.beginPath();
        offCtx.ellipse(px, 212, 56, 12, 0, 0, Math.PI * 2);
        offCtx.fill();

        // Player: estela de ataque, estiramiento y reacción al golpe
        if (state.playerSprite) {
            let pShake = pHitP > 0 ? Math.sin(animState.hitPlayer * 46) * 6 : 0;
            if (atkP > 0.15) {
                offCtx.save();
                offCtx.globalAlpha = 0.22 * atkP;
                drawSprite(state.playerSprite, px - 60 + aOff * 0.45 - 14, py + breath, 120, 120);
                drawSprite(state.playerSprite, px - 60 + aOff * 0.7 - 6, py + breath, 120, 120);
                offCtx.restore();
            }
            offCtx.save();
            offCtx.translate(aOff + pShake, 0);
            if (atkP > 0.1) {
                let stretch = 1 + atkP * 0.05;
                offCtx.translate(px, py + 120);
                offCtx.scale(stretch, 2 - stretch);
                offCtx.translate(-px, -(py + 120));
            }
            drawSprite(state.playerSprite, px - 60, py + breath, 120, 120);
            offCtx.restore();
            if (pHitP > 0.05) drawSpriteFlash(state.playerSprite, px - 60 + pShake, py + breath, 120, 120, 255, 70, 60, pHitP * 0.7);
        }

        // Sombra y resplandor del enemigo
        drawShadow(ex, 212, 46, 9, 0.42);
        drawRadialGlow(ex, 186, 92, 255, 90, 70, 0.10 + (animState.crit > 0 ? 0.10 * animState.crit : 0));

        // Enemy: respiración, squash al recibir golpe y destello
        if (state.enemySprite) {
            let eb = Math.sin(animState.breath + 1.3) * 3;
            offCtx.save();
            offCtx.translate(hOff, 0);
            offCtx.translate(ex, 162);
            offCtx.scale(1 + hitP * 0.07, 1 - hitP * 0.09);
            offCtx.translate(-ex, -162);
            offCtx.globalAlpha = hitP > 0 ? 0.78 + 0.22 * (1 - hitP) : 1;
            drawSprite(state.enemySprite, ex - 44, ey + eb, 88, 88);
            offCtx.globalAlpha = 1;
            offCtx.restore();
            if (hitP > 0.05) drawSpriteFlash(state.enemySprite, ex - 44 + hOff, ey + eb, 88, 88, 255, 255, 255, hitP * 0.8);
        }

        // Efecto de ataque
        if (animState.atk > 0.12 && state.effectSprite) {
            let aa = Math.min((animState.atk - 0.12) / 0.18, 1);
            offCtx.save();
            offCtx.globalAlpha = aa;
            offCtx.translate(hOff, 0);
            let rot = Math.sin(animTime * 30) * 0.4;
            offCtx.translate(ex, ey + 40);
            offCtx.rotate(rot);
            let es = 96 + (1 - aa) * 26;
            drawSprite(state.effectSprite, -es / 2, -es / 2, es, es);
            offCtx.restore();
            drawRadialGlow(ex, ey + 40, 84, 255, 220, 140, 0.16 * aa);
        }

        // Names con sombra
        offCtx.font = 'bold 12px monospace';
        offCtx.textAlign = 'center';
        textShadow(state.playerName || '', px, py + 130, rgb(230, 236, 248));
        textShadow(state.enemyName || '', ex, ey + 90, rgb(245, 92, 88));

        // HP bars
        if (state.playerHpBar) drawHpBar(px - 60, py + 137, 120, 10, state.playerHpBar.current, state.playerHpBar.max, COLORS.hpGreen);
        if (state.enemyHpBar) drawHpBar(ex - 60, ey + 96, 120, 10, state.enemyHpBar.current, state.enemyHpBar.max, COLORS.hpRed);

        // Intención del enemigo: qué hará en la próxima ronda
        if (state.enemyIntent) {
            let danger = state.enemyIntent.indexOf('Aliento') >= 0 || state.enemyIntent.indexOf('BREATH') >= 0 || state.enemyIntent.indexOf('Breath') >= 0;
            offCtx.fillStyle = rgb(8, 10, 22, 0.55);
            offCtx.fillRect(ex - 100, ey + 110, 200, 16);
            offCtx.font = (danger ? 'bold ' : '') + '10px monospace';
            offCtx.textAlign = 'center';
            textShadow(L('Intención: ', 'Intent: ') + state.enemyIntent, ex, ey + 122, danger ? rgb(255, 120, 66) : rgb(180, 202, 236));
        }

        // Round counter
        offCtx.fillStyle = rgb(8, 10, 22, 0.5);
        offCtx.fillRect(W / 2 - 44, 186, 88, 20);
        offCtx.font = '11px monospace';
        offCtx.textAlign = 'center';
        textShadow(L('Ronda ', 'Round ') + (state.combatRound || 0), W / 2, 200, rgb(170, 182, 208));

        // Habilidad de clase disponible
        if (state.skillName) {
            offCtx.font = '10px monospace';
            offCtx.textAlign = 'center';
            textShadow(state.skillName + ': ' + (state.skillUses || 0) + L(' uso', ' use'), px, py + 162, (state.skillUses || 0) > 0 ? rgb(170, 224, 255) : rgb(116, 122, 144));
        }

        // Oscuridad: antorcha apagada (viñeta alrededor del héroe)
        if (state.darkness) {
            let dg = offCtx.createRadialGradient(px, 140, 24, px, 140, 380);
            dg.addColorStop(0, 'rgba(36, 18, 58, 0.16)');
            dg.addColorStop(0.5, 'rgba(16, 8, 30, 0.52)');
            dg.addColorStop(1, 'rgba(6, 2, 14, 0.82)');
            offCtx.fillStyle = dg;
            offCtx.fillRect(-20, -20, W + 40, H + 40);
            offCtx.font = 'bold 11px monospace';
            offCtx.textAlign = 'center';
            let darkLabel = L('A OSCURAS (-25% daño)', 'IN THE DARK (-25% damage)');
            let darkW = offCtx.measureText(darkLabel).width;
            let darkX = W / 2 + 8;
            textShadow(darkLabel, darkX, 222, rgb(196, 156, 255));
            drawIcon('moon', darkX - darkW / 2 - 8, 218, 13, 196, 156, 255, 1);
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  SPRITE DRAWING
    // ═══════════════════════════════════════════════════════════════════════════════
    const _spriteCache = new Map();
    // La clave se calcula una sola vez por objeto sprite (antes se recorría en cada fotograma).
    const _spriteKeyCache = new WeakMap();

    function _getSpriteKey(sprite) {
        if (!sprite || !sprite.pixels || sprite.width <= 0 || sprite.height <= 0) return '';
        let cached = _spriteKeyCache.get(sprite);
        if (cached !== undefined) return cached;
        // Hash FNV-1a muestreando ~256 píxeles: única por contenido y calculada una sola vez
        let hash = 2166136261;
        const total = sprite.pixels.length;
        const step = Math.max(1, Math.floor(total / 256));
        for (let i = 0; i < total; i += step) {
            const p = sprite.pixels[i];
            if (!p) continue;
            hash ^= ((p.r | 0) & 255) | (((p.g | 0) & 255) << 8) | (((p.b | 0) & 255) << 16) | (((p.a | 0) & 255) << 24);
            hash = Math.imul(hash, 16777619) >>> 0;
        }
        let key = sprite.width + 'x' + sprite.height + '-' + hash.toString(36);
        _spriteKeyCache.set(sprite, key);
        return key;
    }

    function getSpriteCanvas(sprite) {
        if (!sprite || !sprite.pixels) return null;
        let sw = sprite.width, sh = sprite.height;
        if (sw <= 0 || sh <= 0) return null;

        let key = _getSpriteKey(sprite);
        if (!key) return null;

        let tmp = _spriteCache.get(key);
        if (!tmp) {
            tmp = document.createElement('canvas');
            tmp.width = sw;
            tmp.height = sh;
            let tc = tmp.getContext('2d');
            for (let py = 0; py < sh; py++) {
                for (let px = 0; px < sw; px++) {
                    let p = sprite.pixels[py * sw + px];
                    if (!p || p.a === 0) continue;
                    tc.fillStyle = rgb(p.r, p.g, p.b);
                    tc.fillRect(px, py, 1, 1);
                }
            }
            if (_spriteCache.size >= 64) {
                const firstKey = _spriteCache.keys().next().value;
                _spriteCache.delete(firstKey);
            }
            _spriteCache.set(key, tmp);
        }
        return tmp;
    }

    function drawSprite(sprite, x, y, w, h) {
        let tmp = getSpriteCanvas(sprite);
        if (!tmp) return;
        offCtx.imageSmoothingEnabled = false;
        offCtx.drawImage(tmp, x, y, w, h);
    }

    // Silueta coloreada en caché para destellos de impacto
    const _flashCache = new Map();
    function drawSpriteFlash(sprite, x, y, w, h, r, g, b, alpha) {
        if (!sprite || !sprite.pixels || alpha <= 0) return;
        let baseKey = _getSpriteKey(sprite);
        if (!baseKey) return;
        let key = baseKey + '#' + r + ',' + g + ',' + b;
        let tmp = _flashCache.get(key);
        let sw = sprite.width, sh = sprite.height;
        if (!tmp) {
            tmp = document.createElement('canvas');
            tmp.width = sw;
            tmp.height = sh;
            let tc = tmp.getContext('2d');
            for (let py = 0; py < sh; py++) {
                for (let px = 0; px < sw; px++) {
                    let p = sprite.pixels[py * sw + px];
                    if (!p || p.a === 0) continue;
                    tc.fillStyle = rgb(r, g, b);
                    tc.fillRect(px, py, 1, 1);
                }
            }
            if (_flashCache.size >= 24) _flashCache.delete(_flashCache.keys().next().value);
            _flashCache.set(key, tmp);
        }
        offCtx.save();
        offCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
        offCtx.imageSmoothingEnabled = false;
        offCtx.drawImage(tmp, x, y, w, h);
        offCtx.restore();
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  HP BAR
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawHpBar(x, y, w, h, current, max, color) {
        const pct = Math.max(0, Math.min(1, max > 0 ? current / max : 0));
        // Barra fantasma animada al recibir daño
        const id = x + ':' + y + ':' + w;
        let ghost = hpGhost[id];
        if (ghost === undefined) ghost = pct;
        else ghost += (pct - ghost) * 0.14;
        if (Math.abs(ghost - pct) < 0.001) ghost = pct;
        hpGhost[id] = ghost;
        const base = pct > 0.5 ? [76, 224, 98] : pct > 0.25 ? [246, 200, 60] : [244, 76, 70];
        const light = [Math.min(255, base[0] + 72), Math.min(255, base[1] + 72), Math.min(255, base[2] + 72)];
        const dark = [Math.max(0, base[0] - 82), Math.max(0, base[1] - 82), Math.max(0, base[2] - 82)];
        // Marco con fondo oscuro
        offCtx.fillStyle = rgb(8, 10, 18, 0.92);
        offCtx.fillRect(x - 2, y - 2, w + 4, h + 4);
        offCtx.fillStyle = rgb(34, 40, 58, 0.95);
        offCtx.fillRect(x, y, w, h);
        // Fantasma de daño
        const ghostPct = Math.max(pct, ghost);
        if (ghostPct > pct + 0.002) {
            offCtx.fillStyle = rgb(255, 236, 200, 0.75);
            offCtx.fillRect(x, y, Math.floor(w * ghostPct), h);
        }
        // Relleno con degradado vertical
        const fw = Math.floor(w * pct);
        if (fw > 0) {
            let gr = offCtx.createLinearGradient(0, y, 0, y + h);
            gr.addColorStop(0, rgb(light[0], light[1], light[2]));
            gr.addColorStop(0.45, rgb(base[0], base[1], base[2]));
            gr.addColorStop(1, rgb(dark[0], dark[1], dark[2]));
            offCtx.fillStyle = gr;
            offCtx.fillRect(x, y, fw, h);
            offCtx.fillStyle = rgb(255, 255, 255, 0.22);
            offCtx.fillRect(x, y, fw, 1);
        }
        // Divisiones
        offCtx.fillStyle = rgb(0, 0, 0, 0.22);
        for (let i = 1; i < 10; i++) {
            let tx = x + Math.floor(w * i / 10);
            offCtx.fillRect(tx, y, 1, h);
        }
        // Borde y brillo superior
        offCtx.strokeStyle = rgb(124, 140, 174, 0.9);
        offCtx.lineWidth = 1;
        offCtx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
        offCtx.fillStyle = rgb(255, 255, 255, 0.08);
        offCtx.fillRect(x - 2, y - 2, w + 4, 1);
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  LOG
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawLog() {
        if (!state.messages || state.messages.length === 0) return;
        let msgs = state.messages.slice(-6);
        // Panel con degradado y línea dorada superior
        let lg = offCtx.createLinearGradient(0, H - 110, 0, H);
        lg.addColorStop(0, 'rgba(8, 10, 22, 0.82)');
        lg.addColorStop(0.18, 'rgba(8, 10, 22, 0.92)');
        lg.addColorStop(1, 'rgba(4, 6, 14, 0.96)');
        offCtx.fillStyle = lg;
        offCtx.fillRect(0, H - 110, W, 110);
        let topLine = offCtx.createLinearGradient(0, 0, W, 0);
        topLine.addColorStop(0, 'rgba(255, 210, 90, 0)');
        topLine.addColorStop(0.5, 'rgba(255, 210, 90, 0.55)');
        topLine.addColorStop(1, 'rgba(255, 210, 90, 0)');
        offCtx.fillStyle = topLine;
        offCtx.fillRect(0, H - 110, W, 1);

        offCtx.font = '11px monospace';
        offCtx.textAlign = 'left';
        for (let i = 0; i < msgs.length; i++) {
            let msg = msgs[i];
            let color = [200, 200, 200];
            if (msg.includes('CRÍTICO') || msg.includes('CRITICO') || msg.includes('critico') || msg.includes('CRITICAL') || msg.includes('Critical')) color = [255, 160, 40];
            else if (msg.includes('VICTORIA') || msg.includes('Victoria') || msg.includes('SUBISTE') || msg.includes('NIVEL') || msg.includes('VICTORY') || msg.includes('Victory') || msg.includes('LEVEL')) color = [80, 220, 80];
            else if (msg.includes('Derrota') || msg.includes('caído') || msg.includes('caido') || msg.includes('derrotado') || msg.includes('Defeat') || msg.includes('defeat') || msg.includes('DEFEATED')) color = [240, 60, 60];
            else if (msg.includes('Oro') || msg.includes('oro') || msg.includes('EXP') || msg.includes('Gold') || msg.includes('gold')) color = [255, 210, 60];
            else if (msg.includes('Misión') || msg.includes('Botín') || msg.includes('Semilla') || msg.includes('Antorcha') || msg.includes('Quest') || msg.includes('Loot') || msg.includes('Seed') || msg.includes('Torch')) color = [255, 210, 60];
            else if (msg.includes('esquiva') || msg.includes('Esquivas') || msg.includes('dodge') || msg.includes('Dodge') || msg.includes('Dodges')) color = [100, 200, 220];
            else if (msg.includes('Veneno') || msg.includes('VENENO') || msg.includes('Intención') || msg.includes('Poison') || msg.includes('POISON') || msg.includes('Intent')) color = [200, 150, 230];
            let a = 0.6 + (msgs.length > 1 ? (i / (msgs.length - 1)) * 0.4 : 0.4);
            let ly = H - 93 + i * 15;
            offCtx.fillStyle = rgb(color[0], color[1], color[2], 0.85 * a);
            offCtx.fillRect(8, ly - 7, 3, 8);
            offCtx.fillStyle = rgb(0, 0, 0, 0.6);
            offCtx.fillText(msg, 17, ly + 1);
            offCtx.fillStyle = rgb(color[0], color[1], color[2], a);
            offCtx.fillText(msg, 16, ly);
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  FOCUS / PERSISTENCE
    // ═══════════════════════════════════════════════════════════════════════════════
    function focusGame() {
        if (document.activeElement === document.body) {
            document.querySelector('.game-container')?.focus({ preventScroll: true });
        }
    }

    function saveGame(json) {
        try { localStorage.setItem('TextRPG_save', json); return true; }
        catch(e) { console.warn('Save failed:', e); return false; }
    }

    function loadGame() {
        try { return localStorage.getItem('TextRPG_save') || null; }
        catch(e) { return null; }
    }

    function deleteSave() {
        try { localStorage.removeItem('TextRPG_save'); } catch(e) {}
    }

    function hasSave() {
        try { return localStorage.getItem('TextRPG_save') !== null; }
        catch(e) { return false; }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  INDICADOR DE SONIDO EN EL LIENZO
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawSfxIcon() {
        if (!state) return;
        offCtx.save();
        offCtx.font = '11px monospace';
        offCtx.textAlign = 'right';
        offCtx.fillStyle = rgb(150, 160, 185, 0.85);
        offCtx.fillText('[M]', W - 10, 18);
        drawIcon(state.sfxMuted ? 'speakerOff' : 'speaker', W - 42, 14, 14, 150, 160, 185, 0.9);
        offCtx.restore();
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  SONIDO (WebAudio sintetizado, opcional y silenciable con M)
    // ═══════════════════════════════════════════════════════════════════════════════
    let audioCtx = null;
    let sfxMuted = false;
    try { sfxMuted = localStorage.getItem('TextRPG_muted') === '1'; } catch (e) {}

    function ensureAudio() {
        if (sfxMuted) return null;
        try {
            if (!audioCtx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                audioCtx = new AC();
            }
            if (audioCtx.state === 'suspended') audioCtx.resume();
            return audioCtx;
        } catch (e) { return null; }
    }

    function tone(ctx, freq, start, dur, type, vol) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
        gain.gain.exponentialRampToValueAtTime(vol || 0.08, ctx.currentTime + start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + dur + 0.02);
    }

    function playSfx(name) {
        if (sfxMuted) return;
        const ctx = ensureAudio();
        if (!ctx) return;
        try {
            switch (name) {
                case 'attack': tone(ctx, 220, 0, 0.08, 'square', 0.05); break;
                case 'hit': tone(ctx, 140, 0, 0.12, 'sawtooth', 0.07); tone(ctx, 90, 0.05, 0.1, 'square', 0.05); break;
                case 'critical': tone(ctx, 440, 0, 0.08, 'square', 0.08); tone(ctx, 660, 0.07, 0.12, 'square', 0.08); break;
                case 'skill': tone(ctx, 300, 0, 0.07, 'triangle', 0.07); tone(ctx, 520, 0.06, 0.1, 'triangle', 0.08); tone(ctx, 740, 0.13, 0.12, 'triangle', 0.08); break;
                case 'miss': tone(ctx, 180, 0, 0.06, 'sine', 0.04); break;
                case 'heal': tone(ctx, 523, 0, 0.1, 'sine', 0.07); tone(ctx, 784, 0.1, 0.14, 'sine', 0.07); break;
                case 'victory': tone(ctx, 523, 0, 0.1, 'square', 0.07); tone(ctx, 659, 0.12, 0.1, 'square', 0.07); tone(ctx, 784, 0.24, 0.22, 'square', 0.08); break;
                case 'defeat': tone(ctx, 330, 0, 0.16, 'sawtooth', 0.06); tone(ctx, 247, 0.18, 0.18, 'sawtooth', 0.06); tone(ctx, 165, 0.38, 0.3, 'sawtooth', 0.06); break;
                case 'coin': tone(ctx, 880, 0, 0.06, 'square', 0.05); tone(ctx, 1175, 0.07, 0.09, 'square', 0.05); break;
                case 'flee': tone(ctx, 400, 0, 0.1, 'triangle', 0.05); tone(ctx, 250, 0.1, 0.15, 'triangle', 0.05); break;
                case 'loot': tone(ctx, 660, 0, 0.07, 'triangle', 0.06); tone(ctx, 880, 0.08, 0.1, 'triangle', 0.06); break;
            }
        } catch (e) {}
    }

    function isMuted() { return sfxMuted; }

    function toggleMute() {
        sfxMuted = !sfxMuted;
        try { localStorage.setItem('TextRPG_muted', sfxMuted ? '1' : '0'); } catch (e) {}
        if (!sfxMuted) playSfx('heal');
        return sfxMuted;
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  MARCAS LOCALES (mejores puntuaciones)
    // ═══════════════════════════════════════════════════════════════════════════════
    const RECORDS_KEY = 'TextRPG_records';

    function getRecords() {
        try {
            const raw = localStorage.getItem(RECORDS_KEY);
            const list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) { return []; }
    }

    function saveRecord(score, summary) {
        try {
            const list = getRecords();
            list.push({ score: Number(score) || 0, summary: String(summary || ''), date: new Date().toISOString().slice(0, 10) });
            list.sort(function (a, b) { return b.score - a.score; });
            localStorage.setItem(RECORDS_KEY, JSON.stringify(list.slice(0, 5)));
            return true;
        } catch (e) { return false; }
    }

    function getBestRecordText() {
        const list = getRecords();
        if (!list.length) return '';
        const best = list[0];
        return L('Mejor marca: ', 'Best score: ') + best.score + ' · ' + best.summary;
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  EXPORTAR / IMPORTAR COPIA
    // ═══════════════════════════════════════════════════════════════════════════════
    function exportSave() {
        return loadGame() || '';
    }

    function copyText(text) {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text);
                return true;
            }
        } catch (e) {}
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return ok;
        } catch (e) { return false; }
    }

    function downloadText(filename, text) {
        try {
            const blob = new Blob([text], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename || L('textrpg-partida.json', 'textrpg-save.json');
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        } catch (e) {}
    }

    window.TextRPG = window.TextRPG || {};
    window.TextRPG.Renderer = {
        init, pushState, focusGame, saveGame, loadGame, deleteSave, hasSave,
        playSfx, isMuted, toggleMute,
        saveRecord, getBestRecordText,
        exportSave, copyText, downloadText,
        initClassPreviews,
        getLanguage, setLanguageAndReload
    };
})();
