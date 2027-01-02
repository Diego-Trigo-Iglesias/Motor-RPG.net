(function () {
    'use strict';

    const W = 800, H = 450;
    // Accesibilidad: con movimiento reducido se desactivan temblores y destellos.
    const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let canvas, ctx, offscreen, offCtx;
    let animTime = 0, lastTime = 0, frameDt = 0;
    let state = null;
    let animState = { atk: 0, hit: 0, shakeX: 0, shakeY: 0, flash: 0, flashTint: [255, 255, 255], hitPlayer: 0, crit: 0, hitStop: 0, zoom: 0, zoomX: 400, zoomY: 225 };
    // Animación de ronda de combate (coreografía por clase y acción) y números flotantes
    let combatFx = null;
    let floatTexts = [];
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

    // index.html es estático y va en español: la pestaña toma el nombre del idioma activo
    document.title = L('Leyendas de Valdumbra — RPG pixel art', 'Legends of Valdumbra — Pixel art RPG');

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
            p.vx *= Math.pow(0.98, dt * 60);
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

    // Parte un texto por palabras para que cada línea quepa en maxW con la fuente activa
    function wrapLines(text, maxW) {
        const lines = [];
        for (const word of text.split(' ')) {
            const joined = lines.length ? lines[lines.length - 1] + ' ' + word : word;
            if (lines.length && offCtx.measureText(joined).width <= maxW) lines[lines.length - 1] = joined;
            else lines.push(word);
        }
        return lines;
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


        offscreen = document.createElement('canvas');
        offscreen.width = W;
        offscreen.height = H;
        offCtx = offscreen.getContext('2d');
        offCtx.imageSmoothingEnabled = false;

        // El tamaño en pantalla lo decide el CSS (.canvas-wrapper canvas); aquí solo la nitidez.
        fitCanvas();
        if (window.ResizeObserver) new ResizeObserver(fitCanvas).observe(canvas);
        window.addEventListener('resize', fitCanvas);
        console.assert(snapPose({ rot: 0.012 }, 64, 64).rot === 0, 'el reposo no debe girar el sprite');
        console.assert(snapPose({ sx: 1.006 }, 64, 64).sx === 1 && snapPose({ sy: 0.9 }, 32, 32).sy === 29 / 32, 'el estirón va en texels enteros');
        // Cada pose de reposo y cada pieza madre o parche nombra piezas que su esqueleto tiene
        for (const n in RIGS) {
            const r = RIGS[n], has = function (k) { return !k || k in r.parts; };
            console.assert(Object.keys(r.idle(0)).every(has) && Object.keys(r.parts).every(function (k) { return has(r.parts[k].parent); })
                && (r.patch || []).every(function (q) { return has(q[6]); }), 'esqueleto mal armado: ' + n);
        }

        lastTime = performance.now();
        requestAnimationFrame(loop);
        return true;
    }

    // El lienzo se amplía por un factor entero (píxeles todos iguales) y el CSS lo reduce suavizando
    // hasta el tamaño de pantalla: así no hay columnas de píxeles de anchos distintos que «bailen».
    function fitCanvas() {
        if (!canvas) return;
        const ratio = (canvas.clientWidth || W) * (window.devicePixelRatio || 1) / W;
        const k = Math.max(1, Math.min(4, Math.ceil(ratio - 0.01)));
        if (canvas.width !== W * k) { canvas.width = W * k; canvas.height = H * k; }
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
        if (state && state.screen === 'Combat' && s.screen === 'Combat') {
            if (s.combatRound !== state.combatRound) {
                startCombatFx(s);
            } else {
                // Mismo round: poción/curación u objeto de combate (bomba) sin nueva ronda
                let prevHp = state.playerHpBar ? state.playerHpBar.current : 0;
                let curHp = s.playerHpBar ? s.playerHpBar.current : 0;
                if (curHp > prevHp) {
                    let heal = curHp - prevHp;
                    spawnParticles(120, 150, reduceMotion ? 8 : 22, [[120, 240, 150], [210, 255, 190], [80, 200, 120]], 90, 0.7, -60);
                    addFloatText(120, 108, '+' + heal, [120, 240, 150], 15, false);
                }
                if (s.enemyHpBar && state.enemyHpBar && s.enemyHpBar.current < state.enemyHpBar.current) {
                    let dmg = state.enemyHpBar.current - s.enemyHpBar.current;
                    spawnParticles(580, 128, reduceMotion ? 8 : 18, [[255, 240, 180], [255, 160, 80], [255, 255, 255]], 140, 0.6, 260);
                    addFloatText(580, 92, String(dmg), [255, 236, 160], 17, true);
                    if (!reduceMotion) { animState.shakeX = 5; animState.shakeY = 3; animState.flash = 0.3; animState.flashTint = [255, 200, 120]; }
                }
            }
        }
        if (state && state.screen !== 'Victory' && s.screen === 'Victory') {
            spawnParticles(W / 2, 170, 30, [[255, 220, 80], [255, 250, 200], [255, 170, 50]], 210, 0.9, 160);
        }
        if (state && state.screen !== 'Combat' && s.screen === 'Combat') {
            combatFx = null;
            floatTexts.length = 0;
            animState.hit = 0; animState.hitPlayer = 0; animState.atk = 0; animState.crit = 0; animState.hitStop = 0;
            if (!reduceMotion) { animState.shakeX = 2; animState.shakeY = 1; animState.flash = 0.2; }
        }
        // El objeto llega ya deserializado desde Blazor: clonarlo otra vez duplicaba el coste de cada acción.
        state = s;
    }

    function loop(now) {
        let dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        animTime += dt;
        frameDt = dt;

        if (animState.hitStop > 0) animState.hitStop = Math.max(0, animState.hitStop - dt);
        if (animState.atk > 0) animState.atk = Math.max(0, animState.atk - dt);
        if (animState.hit > 0) animState.hit = Math.max(0, animState.hit - dt);
        // Amortiguación por tiempo, no por fotograma: igual a 60 que a 144 Hz
        const damp = Math.pow(0.92, dt * 60);
        if (animState.shakeX > 0) animState.shakeX *= damp;
        if (animState.shakeY > 0) animState.shakeY *= damp;
        if (animState.flash > 0) animState.flash = Math.max(0, animState.flash - dt * 3);
        if (animState.hitPlayer > 0) animState.hitPlayer = Math.max(0, animState.hitPlayer - dt);
        if (animState.crit > 0) animState.crit = Math.max(0, animState.crit - dt);
        if (animState.zoom > 0.0005) animState.zoom *= Math.exp(-dt * 11); else animState.zoom = 0;
        updateFloatTexts(dt);
        if (combatFx && combatFx.active) updateCombatFx(animState.hitStop > 0 ? 0 : dt);
        updateParticles(dt);

        render();
        // Cámara: golpe de zoom alrededor del impacto manteniendo el píxel art nítido
        const zoomNow = (!reduceMotion && animState.zoom > 0.004 && state && state.screen === 'Combat') ? 1 + animState.zoom : 1;
        const fw = W / zoomNow, fh = H / zoomNow;
        const fx0 = Math.max(0, Math.min(W - fw, animState.zoomX - fw / 2));
        const fy0 = Math.max(0, Math.min(H - fh, animState.zoomY - fh / 2));
        ctx.imageSmoothingEnabled = false;   // se pierde cada vez que cambia el tamaño del lienzo
        ctx.drawImage(offscreen, fx0, fy0, fw, fh, 0, 0, canvas.width, canvas.height);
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
            travelState.progress += travelState.progress < 1 ? frameDt / travelState.duration : 0;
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

        // Temblor en píxeles enteros: con fracciones, todos los bordes de la escena se emborronan
        let sx = !reduceMotion && animState.shakeX > 0.5 ? Math.round(Math.sin(animTime * 130) * animState.shakeX) : 0;
        let sy = !reduceMotion && animState.shakeY > 0.5 ? Math.round(Math.cos(animTime * 150) * animState.shakeY) : 0;

        offCtx.save();
        offCtx.translate(sx, sy);

        if (state.screen === 'Combat' || state.screen === 'Victory' || state.screen === 'Defeat') {
            drawCombat();
            drawParticles();
            // Combat red tint
            offCtx.fillStyle = 'rgba(200,30,30,0.05)';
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
            let c = animState.flashTint || (state.animations && state.animations.isCritical ? [255, 200, 50] : [255, 255, 255]);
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
        window.TextRPG.Backgrounds.draw(offCtx, state.location || 'village', reduceMotion ? 0 : animTime);
    }

    function fillRect(x, y, w, h, r, g, b, a) {
        offCtx.fillStyle = a !== undefined ? `rgba(${r|0},${g|0},${b|0},${a})` : rgb(r, g, b);
        offCtx.fillRect(x, y, w, h);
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
    // ═══════════════════════════════════════════════════════════════════════════════
    //  TRAVEL ANIMATION — sprite transition between locations
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawTravelAnimation() {
        const p = Math.min(travelState.progress, 1), leaving = p < 0.5, cx = W / 2, cy = H / 2;
        window.TextRPG.Backgrounds.draw(offCtx, leaving ? travelState.fromLoc : travelState.toLoc, reduceMotion ? 0 : animTime);

        // El héroe sale andando del lugar de origen y entra, también andando, en el de destino
        const k = leaving ? p * 2 : (p - 0.5) * 2;
        const x = leaving ? 120 + k * k * 330 : 120 - (1 - k) * (1 - k) * 190;
        if (state.playerSprite) {
            const pose = idlePose(0.4);
            pose.rig = classKey(state.playerClass);
            pose.breathe = false;
            pose.lean = 3;
            pose.walk = x * 0.08;
            pose.walkAmp = 1;
            drawShadow(x, 211, 42, 8, 0.45);
            drawSpriteFlex(state.playerSprite, x, 190, 0, -40, 120, 120, pose);
        }
        // Fundido a negro en el cambio de escenario
        const fade = clamp01(1 - Math.abs(p - 0.5) / 0.14);
        if (fade > 0) fillRect(0, 0, W, H, 6, 8, 18, fade);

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
        offCtx.font = 'bold 17px monospace';
        textShadow(L('L E Y E N D A S   D E', 'L E G E N D S   O F'), cx, 64, rgb(255, 232, 156));
        offCtx.font = 'bold 52px monospace';
        offCtx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        offCtx.fillText('VALDUMBRA', cx + 4, 112 + 4);
        let tg = offCtx.createLinearGradient(0, 66, 0, 114);
        tg.addColorStop(0, '#fff6c2');
        tg.addColorStop(0.45, '#ffd440');
        tg.addColorStop(1, '#a86a12');
        offCtx.fillStyle = tg;
        offCtx.fillText('VALDUMBRA', cx, 112);
        offCtx.lineWidth = 1;
        offCtx.strokeStyle = 'rgba(50, 26, 8, 0.75)';
        offCtx.strokeText('VALDUMBRA', cx, 112);

        // Adorno bajo el título
        offCtx.fillStyle = rgb(255, 210, 90, 0.45);
        offCtx.fillRect(cx - 150, 132, 300, 1);
        offCtx.fillStyle = rgb(255, 232, 156, 0.85);
        offCtx.fillRect(cx - 44, 131, 88, 2);
        drawTriangle(cx, 124, cx - 9, 134, cx + 9, 134, 255, 220, 110, 0.9);

        offCtx.font = '15px monospace';
        offCtx.fillStyle = rgb(184, 194, 222);
        offCtx.fillText(L('Forja tu leyenda antes de que caiga la noche.', 'Forge your legend before night falls.'), cx, 158);

        // Personajes sobre pedestales de luz: respiran con poses reales y, cada pocos segundos,
        // cada clase ensaya su ataque característico (tajo, orbe arcano o tajo gemelo).
        let heroes = state.titleSprites && state.titleSprites.length ? state.titleSprites : (state.playerSprite ? [state.playerSprite] : []);
        if (heroes.length) {
            let gap = heroes.length === 3 ? 150 : 96;
            let startX = cx - gap * (heroes.length - 1) / 2;
            for (let i = 0; i < heroes.length; i++) {
                let hx = startX + i * gap;
                let cycle = (animTime * 0.24 + i * 0.31) % 1;
                let strike = cycle < 0.16 ? Math.sin((cycle / 0.16) * Math.PI) : 0;
                let ci = i % 3;
                let tint = CLASS_TINTS[ci];
                let lunge = strike * (ci === 0 ? 14 : (ci === 1 ? 3 : 22));
                drawRadialGlow(hx, 300, 86, 255, 200, 110, 0.14 + Math.sin(animTime * 2 + i) * 0.03 + strike * 0.12);
                drawShadow(hx + lunge, 328, 42, 8, 0.4);
                offCtx.fillStyle = rgb(255, 214, 140, 0.08 + strike * 0.07);
                offCtx.beginPath();
                offCtx.ellipse(hx, 332, 54 + strike * 5, 12, 0, 0, Math.PI * 2);
                offCtx.fill();
                if (ci === 1 && strike > 0.02) {
                    drawMagicCircle(hx, 332, 48, Math.min(1, strike * 1.6), { main: tint, light: [206, 224, 255], glow: [120, 160, 255] }, 0.75, animTime * 1.5);
                }
                drawSpriteFlex(heroes[i], hx + lunge, 326, 0, -56, 112, 112, showcasePose(ci, i * 1.3 + 0.5, strike, lunge));
                if (strike > 0.02) {
                    if (ci === 0) {
                        drawSlashArc(hx + 42 + lunge * 1.4, 252, 36, -2.45, 0.65, 9 + strike * 3, strike, [255, 226, 170], 1, null);
                        if (strike > 0.2) drawStreak(hx + 18, 278, hx + 38 + lunge, 274, 4, [255, 224, 170], 0.6 * strike);
                    } else if (ci === 1) {
                        let mpal = { main: tint, light: [206, 224, 255], glow: [120, 160, 255] };
                        let charge = clamp01((strike - 0.05) / 0.35);
                        drawOrb(hx + 40, 252, 2.5 + charge * 6.5, mpal, 0.95, animTime);
                        if (strike > 0.3) {
                            let u = clamp01((strike - 0.3) / 0.6);
                            let ox = hx + 44 + u * 94, oy = 252 - Math.sin(u * Math.PI) * 14;
                            drawRadialGlow(ox, oy, 24, 120, 160, 255, 0.35 * (1 - u * 0.5));
                            drawOrb(ox, oy, 6.5 + Math.sin(animTime * 20) * 1.2, mpal, 1, animTime);
                        }
                    } else {
                        drawDashStreaks(hx - 46, hx - 46 + lunge * 2.4, 258, { light: [206, 255, 192] }, 0.75 * strike);
                        let k1 = clamp01((strike - 0.08) / 0.5), k2 = clamp01((strike - 0.2) / 0.5);
                        drawSlashX(hx + 50 + lunge * 1.5, 254, 38, k1, k2, 8, { main: [120, 230, 140], light: [206, 255, 192] }, 1);
                    }
                }
            }
        }
        if (state.enemySprite && !heroes.length) {
            drawSprite(state.enemySprite, cx - 32, 220, 64, 64);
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
            let lunge = strike * (i % 3 === 0 ? 18 : (i % 3 === 1 ? 4 : 30));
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
            drawShadow(hx + lunge, 334, 48, 9, 0.42);
            offCtx.fillStyle = rgb(tint[0], tint[1], tint[2], 0.16);
            offCtx.beginPath();
            offCtx.ellipse(hx, 334, 62, 14, 0, 0, Math.PI * 2);
            offCtx.fill();
            offCtx.strokeStyle = rgb(255, 216, 140, 0.32 + strike * 0.35);
            offCtx.lineWidth = 1;
            offCtx.beginPath();
            offCtx.ellipse(hx, 334, 54 + strike * 6, 11 + strike, 0, 0, Math.PI * 2);
            offCtx.stroke();

            // Héroe: respiración, inclinación y estirón al atacar (bandas de píxel animadas)
            const selPose = showcasePose(i % 3, i, strike, lunge);
            if (i % 3 === 2 && strike > 0.05) drawSpriteFlex(heroes[i], hx - lunge * 1.2, baseY + 132, 0, -38, 124, 124, selPose, { tint: [120, 230, 140], alpha: 0.28 * strike });
            drawSpriteFlex(heroes[i], hx + lunge, baseY + 132, 0, -38, 124, 124, selPose);

            // Ataque distintivo por clase (1.6.0): tajo, orbe arcano o tajo gemelo
            let ci = i % 3;
            if (ci === 0) {
                drawSlashArc(hx + 58 + lunge * 1.8, 214, 58, -2.45, 0.65, 12 + strike * 5, strike, tint, 1, null);
                if (strike > 0.15) drawStreak(hx + 26, 236, hx + 58 + lunge, 232, 5, [255, 224, 170], 0.7 * strike);
                if (strike > 0.3) drawRadialGlow(hx + 66 + lunge, 222, 46, 255, 240, 200, 0.24 * strike);
            } else if (ci === 1) {
                let mpal = { main: tint, light: [206, 224, 255], glow: [120, 160, 255] };
                drawMagicCircle(hx, 334, 58, Math.min(1, strike * 1.5), mpal, 0.85, animTime * 1.4);
                let charge = clamp01((strike - 0.05) / 0.35);
                drawOrb(hx + 46, 206, 3 + charge * 9, mpal, 0.95, animTime);
                if (strike > 0.35) {
                    let u = clamp01((strike - 0.35) / 0.55);
                    let ox = hx + 50 + u * 78, oy = 206 - Math.sin(u * Math.PI) * 16;
                    for (let j = 3; j >= 1; j--) {
                        let uu = clamp01(u - j * 0.08);
                        offCtx.fillStyle = rgb(tint[0], tint[1], tint[2], 0.25);
                        offCtx.beginPath();
                        offCtx.arc(hx + 50 + uu * 78, 206 - Math.sin(uu * Math.PI) * 16, 7 - j * 1.6, 0, Math.PI * 2);
                        offCtx.fill();
                    }
                    drawOrb(ox, oy, 8 + Math.sin(animTime * 20) * 1.5, mpal, 1, animTime);
                    drawRadialGlow(ox, oy, 30, 120, 160, 255, 0.4 * (1 - u * 0.5));
                }
            } else {
                if (strike > 0.05) {
                    drawDashStreaks(hx - 64, hx - 64 + lunge * 2.6, 214, { light: [206, 255, 192] }, 0.8 * strike);
                }
                let k1 = clamp01((strike - 0.08) / 0.5), k2 = clamp01((strike - 0.2) / 0.5);
                drawSlashX(hx + 64 + lunge * 1.6, 214, 46, k1, k2, 9, { main: [120, 230, 140], light: [206, 255, 192] }, 1);
                if (strike > 0.3) drawRadialGlow(hx + 70 + lunge, 216, 40, 110, 240, 140, 0.24 * strike);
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
            if (el.width !== 192) el.width = 192;
            if (el.height !== 192) el.height = 192;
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

            // Plataforma y sombra
            c.fillStyle = rgb(0, 0, 0, 0.4);
            c.beginPath();
            c.ellipse(size / 2, size * 0.86, size * 0.30, size * 0.06, 0, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = rgb(tint[0], tint[1], tint[2], 0.22);
            c.beginPath();
            c.ellipse(size / 2, size * 0.85, size * 0.34, size * 0.07, 0, 0, Math.PI * 2);
            c.fill();

            // Ataque distintivo por clase en la miniatura (1.6.0)
            let ci = p.index % 3;
            let cx0 = size * 0.5, cy0 = size * 0.52;
            if (strike > 0.02) {
                if (ci === 0) {
                    // Guerrero: tajo amplio con doble filo
                    c.save();
                    c.translate(cx0 + 6, cy0 + 4);
                    let r = size * (0.30 + strike * 0.10);
                    let grad = c.createLinearGradient(-r, -r, r, r);
                    grad.addColorStop(0, 'rgba(255,255,255,0)');
                    grad.addColorStop(0.5, rgb(255, 250, 225, 0.9 * strike));
                    grad.addColorStop(1, rgb(tint[0], tint[1], tint[2], 0.95 * strike));
                    c.strokeStyle = grad;
                    c.lineWidth = 1.5 + strike * 5;
                    c.lineCap = 'round';
                    c.beginPath();
                    c.arc(0, 0, r, -1.0, 0.55, false);
                    c.stroke();
                    c.strokeStyle = rgb(255, 255, 255, 0.8 * strike);
                    c.lineWidth = 1.5;
                    c.beginPath();
                    c.arc(0, 0, r - 6, -0.85, 0.4, false);
                    c.stroke();
                    c.restore();
                } else if (ci === 1) {
                    // Mago: círculo mágico en el suelo + orbe que sale disparado
                    c.save();
                    let mk = Math.min(1, strike * 1.4);
                    c.strokeStyle = rgb(150, 190, 255, 0.7 * mk);
                    c.lineWidth = 1.5;
                    c.beginPath();
                    c.ellipse(cx0, size * 0.86, size * 0.32 * mk, size * 0.09 * mk, 0, 0, Math.PI * 2);
                    c.stroke();
                    c.beginPath();
                    c.ellipse(cx0, size * 0.86, size * 0.2 * mk, size * 0.056 * mk, 0, 0, Math.PI * 2);
                    c.stroke();
                    let charge = clamp01((strike - 0.05) / 0.35);
                    let hx = cx0 + size * 0.24, hy = size * 0.44;
                    let rg = c.createRadialGradient(hx, hy, 0, hx, hy, 16 + charge * 8);
                    rg.addColorStop(0, 'rgba(255,255,255,' + (0.9 * charge) + ')');
                    rg.addColorStop(0.5, rgb(tint[0], tint[1], tint[2], 0.7 * charge));
                    rg.addColorStop(1, 'rgba(120,160,255,0)');
                    c.fillStyle = rg;
                    c.fillRect(hx - 30, hy - 30, 60, 60);
                    c.fillStyle = rgb(206, 224, 255, 0.95);
                    c.beginPath(); c.arc(hx, hy, 3 + charge * 6, 0, Math.PI * 2); c.fill();
                    if (strike > 0.35) {
                        let u = clamp01((strike - 0.35) / 0.55);
                        let ox = hx + u * size * 0.42, oy = hy - Math.sin(u * Math.PI) * 10;
                        for (let j = 3; j >= 1; j--) {
                            let uu = clamp01(u - j * 0.08);
                            c.fillStyle = rgb(tint[0], tint[1], tint[2], 0.22);
                            c.beginPath(); c.arc(hx + uu * size * 0.42, hy - Math.sin(uu * Math.PI) * 10, 6 - j * 1.4, 0, Math.PI * 2); c.fill();
                        }
                        c.fillStyle = rgb(206, 224, 255, 0.95);
                        c.beginPath(); c.arc(ox, oy, 7, 0, Math.PI * 2); c.fill();
                        c.fillStyle = 'rgba(255,255,255,0.95)';
                        c.beginPath(); c.arc(ox - 2, oy - 2, 3, 0, Math.PI * 2); c.fill();
                    }
                    c.restore();
                } else {
                    // Pícaro: estela de dash + tajo en X
                    c.save();
                    c.strokeStyle = rgb(130, 235, 150, 0.55 * strike);
                    c.lineWidth = 2;
                    for (let j = 0; j < 3; j++) {
                        let yy = cy0 - 18 + j * 16;
                        c.beginPath();
                        c.moveTo(cx0 - 40 - j * 4, yy);
                        c.lineTo(cx0 - 8 - j * 2, yy);
                        c.stroke();
                    }
                    c.translate(cx0 + 10, cy0);
                    c.strokeStyle = rgb(206, 255, 192, 0.95 * strike);
                    c.lineWidth = 2 + strike * 3;
                    c.lineCap = 'round';
                    c.beginPath(); c.arc(0, 0, size * 0.3, -2.1, 0.2, false); c.stroke();
                    c.beginPath(); c.arc(0, 0, size * 0.27, 0.8, 3.1, false); c.stroke();
                    c.restore();
                }
            }

            // Héroe: miniatura animada por bandas (respiración, ataque y vaivén)
            if (heroes && heroes[p.index % heroes.length]) {
                let drawSize = size * (96 / 144);
                let lunge = strike * (p.index % 3 === 0 ? 11 : (p.index % 3 === 1 ? 0 : 17));
                drawSpriteFlexOn(c, heroes[p.index % heroes.length], size * 0.5 + lunge, size * 0.86, 0, -drawSize / 2, drawSize, drawSize, showcasePose(p.index % 3, p.index, strike, lunge));
            }
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    //  MAIN SCENE
    // ═══════════════════════════════════════════════════════════════════════════════
    function drawMainScene() {
        // Plataforma de luz y sombra bajo el héroe
        drawRadialGlow(120, 198, 82, 255, 208, 128, 0.11 + Math.sin(animTime * 1.4) * 0.02);
        drawShadow(120, 211, 42, 8, 0.45);
        if (state.playerSprite) {
            offCtx.fillStyle = rgb(255, 214, 140, 0.08 + Math.sin(animTime * 2) * 0.02);
            offCtx.beginPath();
            offCtx.ellipse(120, 212, 56, 13, 0, 0, Math.PI * 2);
            offCtx.fill();
            const idleMain = idlePose(0.4);
            idleMain.rig = classKey(state.playerClass);
            drawSpriteFlex(state.playerSprite, 120, 190, 0, -40, 120, 120, idleMain);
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

        // Emblema, nombre y descripción de la localización en panel enmarcado
        offCtx.textAlign = 'left';
        offCtx.font = 'bold 14px monospace';
        const nameLines = wrapLines(state.locationName || '', 134);
        offCtx.font = '11px monospace';
        const descLines = wrapLines(state.locationDesc || '', 134);
        const descTop = 92 + nameLines.length * 16;
        const panelH = descTop + descLines.length * 13 - 20;
        offCtx.fillStyle = rgb(8, 10, 22, 0.75);
        offCtx.fillRect(W - 152, 14, 140, panelH);
        offCtx.strokeStyle = rgb(96, 114, 152, 0.55);
        offCtx.lineWidth = 1;
        offCtx.strokeRect(W - 152.5, 14.5, 140, panelH);
        if (state.locationSprite) drawSprite(state.locationSprite, W - 130, 21, 96, 48);
        descLines.forEach((line, i) => textShadow(line, W - 148, descTop + i * 13, rgb(160, 170, 194)));
        offCtx.font = 'bold 14px monospace';
        nameLines.forEach((line, i) => textShadow(line, W - 148, 92 + i * 16, rgb(255, 210, 90)));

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
    // ═════════════════════════════════════════════════════════════════════════════════
    //  COMBAT FX 1.7.0 — pixel art animado, coreografía por clase y cámara de impacto
    // ════════════════════════════════════════════════════════════════════════════════
    // ── Constantes y paletas de combate ───────────────────────────────────────
    const COMBAT_LAYOUT = { px: 120, py: 80, ex: 580, ey: 80 };
    const CLASS_FX = {
        warrior: { main: [214, 122, 78], light: [255, 224, 170], glow: [255, 120, 60] },
        mage:    { main: [110, 132, 236], light: [206, 224, 255], glow: [120, 160, 255] },
        rogue:   { main: [92, 196, 104], light: [206, 255, 192], glow: [90, 230, 130] }
    };

    function classKey(name) {
        const n = String(name || '').toLowerCase();
        if (n.indexOf('mag') === 0) return 'mage';
        if (n.indexOf('rog') === 0 || n.indexOf('pic') === 0 || n.indexOf('pí') === 0) return 'rogue';
        return 'warrior';
    }

    function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function easeOut(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 3); }
    function easeIn(t) { t = clamp01(t); return t * t * t; }
    function easeInOut(t) { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function easeOutBack(t) { t = clamp01(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
    function phase(t, start, dur) { return dur <= 0 ? (t >= start ? 1 : 0) : clamp01((t - start) / dur); }
    // Ruido determinista para rayos, líneas de velocidad y chispas
    function fract(x) { return x - Math.floor(x); }
    function prand(seed, i) { return fract(Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453); }

    // ── Números flotantes (daño, crítico, curación, estados) ──────────────────
    function addFloatText(x, y, text, color, size, crit) {
        const life = crit ? 1.22 : 0.98;
        floatTexts.push({
            x: x, y: y, text: String(text), color: color || [255, 255, 255],
            size: size || 15, crit: !!crit, life: life, max: life,
            vx: (Math.random() - 0.5) * 18, vy: crit ? -74 : -50, scale: crit ? 1.9 : 1.15
        });
        if (floatTexts.length > 24) floatTexts.shift();
    }

    function updateFloatTexts(dt) {
        for (let i = floatTexts.length - 1; i >= 0; i--) {
            const f = floatTexts[i];
            f.life -= dt;
            if (f.life <= 0) { floatTexts.splice(i, 1); continue; }
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.vy += 80 * dt;
            f.scale += (1 - f.scale) * Math.min(1, dt * 9);
        }
    }

    function drawFloatTexts() {
        if (!floatTexts.length) return;
        offCtx.save();
        offCtx.textAlign = 'center';
        for (let i = 0; i < floatTexts.length; i++) {
            const f = floatTexts[i];
            const k = clamp01(f.life / f.max);
            const age = 1 - k;
            const alpha = k > 0.3 ? 1 : k / 0.3;
            let sc = f.scale;
            if (f.crit && age < 0.24) sc = f.scale * (1 + (1 - age / 0.24) * 0.6);
            const size = Math.max(8, Math.round(f.size * sc));
            const x = Math.round(f.x), y = Math.round(f.y);
            offCtx.font = 'bold ' + size + 'px monospace';
            offCtx.globalAlpha = alpha;
            offCtx.fillStyle = 'rgba(0,0,0,0.9)';
            offCtx.fillText(f.text, x + 2, y + 2);
            offCtx.fillText(f.text, x - 2, y + 2);
            offCtx.fillStyle = rgb(f.color[0], f.color[1], f.color[2]);
            offCtx.fillText(f.text, x, y);
            if (f.crit) {
                offCtx.fillStyle = rgb(255, 255, 255, 0.6 * alpha);
                offCtx.fillText(f.text, x - 1, y - 2);
            }
        }
        offCtx.restore();
    }

    // ── Línea de tiempo de la ronda ───────────────────────────────────────────
    function startCombatFx(s) {
        const A = (s && s.animations) || {};
        const cls = classKey(A.playerClass || s.playerClass);
        const action = (A.action === 'heavy' || A.action === 'defend' || A.action === 'skill') ? A.action : 'attack';
        const enemyDead = !!(s.enemyHpBar && s.enemyHpBar.current <= 0);
        const enemyStunned = !!A.enemyStunned;
        const enemyDodged = !!A.enemyDodged;
        let hitAt, pDur, castAt = 0;
        if (action === 'defend') { hitAt = -1; pDur = 0.30; }
        else if (cls === 'mage') {
            if (action === 'skill') { castAt = 0.66; hitAt = 0.94; pDur = 1.36; }
            else if (action === 'heavy') { castAt = 0.40; hitAt = 0.74; pDur = 1.10; }
            else { castAt = 0.42; hitAt = 0.50; pDur = 0.86; }
        } else if (cls === 'rogue') {
            if (action === 'skill') { hitAt = 0.36; pDur = 1.04; }
            else if (action === 'heavy') { hitAt = 0.26; pDur = 0.78; }
            else { hitAt = 0.17; pDur = 0.52; }
        } else {
            if (action === 'skill') { hitAt = 0.30; pDur = 1.08; }
            else if (action === 'heavy') { hitAt = 0.46; pDur = 0.92; }
            else { hitAt = 0.26; pDur = 0.64; }
        }
        const eBehavior = String(A.enemyBehavior || 'Normal');
        let eType = 'lunge';
        if (A.bossUnleashing) eType = 'breath';
        else if (eBehavior.toLowerCase().indexOf('venom') === 0) eType = 'venom';
        else if (A.enemyEnraged) eType = 'heavy';
        let eDur = 0.68, eHit = 0.32;
        if (eType === 'breath') { eDur = 1.16; eHit = 0.58; }
        else if (eType === 'heavy') { eDur = 0.84; eHit = 0.44; }
        else if (eType === 'venom') { eDur = 0.76; eHit = 0.38; }
        const enemyStart = action === 'defend' ? 0.40 : pDur + 0.10;
        const enemyActs = !enemyDead && !enemyStunned;
        const hitPlayerAt = enemyActs ? enemyStart + eHit : -1;
        let dur;
        if (enemyActs) dur = enemyStart + eDur + 0.14;
        else if (enemyDead) dur = Math.max(hitAt, pDur) + 1.02;
        else dur = Math.max(hitAt, pDur) + 0.88;
        if (action === 'defend' && !enemyActs) dur = 1.02;

        combatFx = {
            active: true, done: false, t: 0, dur: dur, acc: 0,
            cls: cls, pal: CLASS_FX[cls], action: action, crit: !!A.isCritical,
            skillName: A.skillName || s.skillName || '',
            castAt: castAt,
            eType: enemyActs ? eType : 'none',
            eBehavior: eBehavior,
            hitAt: hitAt, pDur: pDur,
            enemyStart: enemyActs ? enemyStart : -1,
            eDur: eDur, eHit: eHit, hitPlayerAt: hitPlayerAt,
            damageToEnemy: A.damageToEnemy || 0,
            damageToPlayer: A.damageToPlayer || 0,
            flags: {
                enemyDodged: enemyDodged, playerDodged: !!A.playerDodged,
                enemyStunned: enemyStunned, ignoredShield: !!A.ignoredShield,
                shieldActive: !!A.shieldActive, enemyEnraged: !!A.enemyEnraged,
                bossUnleashing: !!A.bossUnleashing, defending: !!A.defending || action === 'defend',
                enemyDead: enemyDead, enemyActs: enemyActs
            },
            ev: {}
        };
        floatTexts.length = 0;
        animState.hit = 0; animState.hitPlayer = 0; animState.atk = 0; animState.crit = 0; animState.hitStop = 0;
        animState.zoom = 0; animState.zoomX = W / 2; animState.zoomY = H / 2;
    }

    function cameraPunch(amount, x, y) {
        if (reduceMotion) return;
        animState.zoom = Math.max(animState.zoom, amount);
        animState.zoomX = x;
        animState.zoomY = y;
    }

    function onPlayerStrike(fx) {
        const pal = fx.pal;
        const flags = fx.flags;
        const eCx = COMBAT_LAYOUT.ex, eCy = 128;
        if (flags.enemyDodged) {
            playSfx('miss');
            addFloatText(eCx + 8, eCy - 52, L('¡ESQUIVADO!', 'DODGED!'), [196, 212, 236], 15, false);
            spawnParticles(eCx + 20, eCy + 12, reduceMotion ? 4 : 10, [[170, 186, 210], [210, 222, 238]], 80, 0.42, 40);
            return;
        }
        const crit = fx.crit;
        const dmg = fx.damageToEnemy;
        const heavy = fx.action === 'heavy' || fx.action === 'skill';
        if (!reduceMotion) {
            animState.hitStop = crit ? 0.13 : (heavy ? 0.095 : 0.07);
            animState.shakeX = crit ? 16 : (heavy ? 12 : 8);
            animState.shakeY = crit ? 10 : (heavy ? 7 : 5);
            animState.flash = crit ? 0.62 : 0.4;
            animState.flashTint = crit ? [255, 224, 130] : [255, 255, 255];
            cameraPunch(crit ? 0.12 : (heavy ? 0.095 : 0.068), eCx + 6, 150);
        }
        animState.hit = 0.46;
        animState.crit = crit ? 0.6 : 0;
        playSfx(crit ? 'critical' : 'hit');
        const cols = crit
            ? [[255, 230, 110], [255, 170, 50], [255, 255, 230], [pal.main[0], pal.main[1], pal.main[2]]]
            : [pal.light, pal.main, [255, 255, 255], [255, 220, 170]];
        spawnParticles(eCx + 6, eCy, reduceMotion ? 8 : (crit ? 54 : (heavy ? 38 : 26)), cols, crit ? 330 : (heavy ? 270 : 220), crit ? 0.9 : 0.66, 330);
        if (flags.ignoredShield) {
            spawnParticles(eCx - 14, eCy, reduceMotion ? 6 : 24, [[180, 235, 255], [240, 250, 255], [120, 190, 240]], 190, 0.6, 180);
        }
        const nudge = (Math.random() - 0.5) * 24;
        if (dmg > 0) {
            addFloatText(eCx + nudge, eCy - 44, String(dmg), crit ? [255, 226, 110] : [255, 248, 230], crit ? 24 : (heavy ? 20 : 18), crit);
            if (crit) addFloatText(eCx + nudge - 4, eCy - 70, L('¡CRÍTICO!', 'CRITICAL!'), [255, 210, 90], 14, false);
        } else {
            addFloatText(eCx + nudge, eCy - 44, '0', [200, 212, 226], 15, false);
        }
        if (flags.shieldActive && !flags.ignoredShield && dmg > 0) {
            addFloatText(eCx + nudge, eCy - 22, L('Escudo', 'Shield'), [150, 220, 255], 12, false);
        }
    }

    function onEnemyStrike(fx) {
        const pCx = COMBAT_LAYOUT.px + 4, pCy = 132;
        const flags = fx.flags;
        if (flags.playerDodged) {
            playSfx('miss');
            addFloatText(pCx, pCy - 46, L('¡ESQUIVADO!', 'DODGED!'), [190, 232, 255], 15, false);
            spawnParticles(pCx + 4, 206, reduceMotion ? 4 : 12, [[170, 196, 220], [220, 236, 250]], 90, 0.48, 60);
            return;
        }
        if (flags.defending) {
            playSfx('hit');
            animState.hitPlayer = 0.3;
            if (!reduceMotion) {
                animState.shakeX = 7; animState.shakeY = 4;
                animState.flash = 0.24; animState.flashTint = [140, 200, 255];
                cameraPunch(0.045, pCx + 10, 150);
            }
            spawnParticles(pCx + 22, pCy, reduceMotion ? 6 : 24, [[150, 220, 255], [220, 245, 255], [90, 160, 240]], 170, 0.55, 120);
            const dmg = fx.damageToPlayer;
            addFloatText(pCx, pCy - 52, dmg > 0 ? ('-' + dmg) : L('BLOQUEADO', 'BLOCKED'), [150, 214, 255], 17, false);
            return;
        }
        playSfx('hit');
        animState.hitPlayer = 0.48;
        if (!reduceMotion) {
            animState.hitStop = 0.07;
            animState.shakeX = 14; animState.shakeY = 8;
            animState.flash = 0.44; animState.flashTint = [255, 80, 60];
            cameraPunch(fx.eType === 'breath' ? 0.095 : 0.07, pCx + 8, 150);
        }
        const dmg = fx.damageToPlayer;
        const cols = fx.eType === 'venom'
            ? [[140, 230, 90], [210, 255, 160], [80, 180, 70]]
            : (fx.eType === 'breath'
                ? [[255, 190, 70], [255, 90, 30], [255, 240, 160]]
                : [[255, 110, 90], [255, 190, 150], [255, 240, 220]]);
        spawnParticles(pCx, pCy, reduceMotion ? 8 : (fx.eType === 'breath' ? 46 : 28), cols, 230, 0.66, 310);
        if (dmg > 0) addFloatText(pCx, pCy - 48, '-' + dmg, [255, 120, 110], fx.eType === 'breath' ? 22 : 18, false);
    }

    function updateCombatFx(dt) {
        const fx = combatFx;
        if (!fx || !fx.active || dt <= 0) return;
        fx.t += dt;
        const t = fx.t;
        const EV = fx.ev;
        const px = COMBAT_LAYOUT.px, ex = COMBAT_LAYOUT.ex;
        const eCx = ex, eCy = 128;

        if (!EV.start && t > 0.01) {
            EV.start = true;
            if (fx.action === 'defend') playSfx('heal');
            else if (fx.action === 'skill') playSfx('skill');
            else playSfx('attack');
        }
        // Chispas de carga mientras prepara el golpe
        if (fx.hitAt > 0 && t < fx.hitAt - 0.04) {
            fx.acc += dt;
            const every = fx.cls === 'mage' ? 0.045 : (fx.action === 'skill' ? 0.05 : 0.06);
            if (fx.acc >= every) {
                fx.acc = 0;
                if (fx.cls === 'mage') {
                    const orb = mageOrb(fx, t);
                    spawnParticles(orb.x, orb.y, reduceMotion ? 1 : 3, [fx.pal.light, fx.pal.main, [255, 255, 255]], 52, 0.42, -60);
                } else if (fx.cls === 'warrior') {
                    spawnParticles(px + 18, 214, reduceMotion ? 1 : 3, [[180, 160, 134], [120, 104, 90], [255, 200, 130]], 42, 0.36, -30);
                } else {
                    spawnParticles(px + 16, 206, 1, [fx.pal.light, fx.pal.main], 36, 0.32, 10);
                }
            }
        }
        if (fx.hitAt >= 0 && !EV.hitEnemy && t >= fx.hitAt) {
            EV.hitEnemy = true;
            onPlayerStrike(fx);
        }
        if (fx.enemyStart >= 0 && !EV.enemyStart && t >= fx.enemyStart) {
            EV.enemyStart = true;
            if (fx.eType === 'breath') playSfx('critical');
            else if (fx.eType === 'venom') playSfx('miss');
            else playSfx('attack');
        }
        if (fx.hitPlayerAt >= 0 && !EV.hitPlayer && t >= fx.hitPlayerAt) {
            EV.hitPlayer = true;
            onEnemyStrike(fx);
        }
        // Ráfagas del haz arcano (Mago, habilidad)
        if (fx.cls === 'mage' && fx.action === 'skill') {
            for (let i = 0; i < 6; i++) {
                const tick = 0.72 + i * 0.055;
                if (!EV['tick' + i] && t >= tick) {
                    EV['tick' + i] = true;
                    spawnParticles(eCx - 16 + Math.random() * 30, eCy - 12 + Math.random() * 30, reduceMotion ? 4 : 14, [[206, 224, 255], [120, 160, 255], [255, 255, 255]], 210, 0.52, 80);
                    if (!reduceMotion) {
                        animState.shakeX = Math.max(animState.shakeX, 5);
                        animState.flash = Math.max(animState.flash, 0.16);
                        animState.flashTint = [150, 190, 255];
                    }
                }
            }
        }
        // Polvo de la carrera/salto del guerrero
        if (fx.cls === 'warrior' && fx.hitAt > 0 && !EV.dashDust && t >= 0.13) {
            EV.dashDust = true;
            spawnParticles(px + 12, 214, reduceMotion ? 6 : 18, [[180, 160, 134], [130, 114, 98], [214, 198, 174]], 130, 0.52, 190);
        }
        if (fx.cls === 'warrior' && fx.action === 'heavy' && !EV.jumpDust && t >= 0.16) {
            EV.jumpDust = true;
            spawnParticles(px + 8, 214, reduceMotion ? 8 : 24, [[180, 160, 134], [130, 114, 98], [214, 198, 174]], 170, 0.55, 140);
        }
        if (fx.cls === 'warrior' && fx.action === 'heavy' && !EV.landDust && fx.hitAt > 0 && t >= fx.hitAt) {
            EV.landDust = true;
            spawnParticles(px + 336, 214, reduceMotion ? 10 : 34, [[190, 170, 144], [136, 118, 100], [230, 208, 170]], 230, 0.6, 210);
        }
        // Humo del pícaro al desvanecerse
        if (fx.cls === 'rogue' && fx.hitAt > 0 && !EV.smokeA && t >= 0.02) {
            EV.smokeA = true;
            spawnParticles(px + 10, 204, reduceMotion ? 6 : 22, [[120, 132, 124], [168, 188, 172], [80, 96, 86]], 100, 0.56, -40);
        }
        if (fx.cls === 'rogue' && fx.action === 'attack' && !EV.dashDust && t >= 0.05) {
            EV.dashDust = true;
            spawnParticles(px + 14, 212, reduceMotion ? 4 : 12, [[120, 132, 124], [168, 188, 172]], 90, 0.42, 60);
        }
        if (fx.cls === 'rogue' && (fx.action === 'heavy' || fx.action === 'skill') && !EV.smokeB && fx.hitAt > 0 && t >= fx.hitAt - 0.06) {
            EV.smokeB = true;
            spawnParticles(fx.action === 'skill' ? ex + 92 : ex + 30, 156, reduceMotion ? 6 : 20, [[120, 132, 124], [168, 188, 172], [90, 230, 130]], 110, 0.56, -40);
        }
        if (fx.cls === 'rogue' && (fx.action === 'heavy' || fx.action === 'skill') && !EV.smokeC && t >= fx.hitAt + 0.26) {
            EV.smokeC = true;
            spawnParticles(ex + 30, 190, reduceMotion ? 5 : 14, [[120, 132, 124], [168, 188, 172]], 90, 0.5, -30);
        }
        // Aliento del jefe: ascuas continuas
        if (fx.eType === 'breath' && fx.enemyStart >= 0 && t >= fx.enemyStart + 0.22 && t <= fx.enemyStart + 0.90) {
            fx.acc += dt;
            if (fx.acc >= 0.045) {
                fx.acc = 0;
                spawnParticles(300 + Math.random() * 200, 128 + Math.random() * 44, reduceMotion ? 2 : 5, [[255, 190, 70], [255, 90, 30], [255, 240, 160]], 90, 0.55, -70);
            }
        }
        // Ceniza de la muerte del enemigo
        if (fx.flags.enemyDead && fx.hitAt >= 0 && t >= fx.hitAt + 0.10 && t <= fx.hitAt + 0.80) {
            fx.acc += dt;
            if (fx.acc >= 0.05) {
                fx.acc = 0;
                spawnParticles(ex - 20 + Math.random() * 44, 110 + Math.random() * 70, reduceMotion ? 2 : 4, [[255, 190, 110], [255, 240, 200], [150, 110, 80]], 50, 0.55, -90);
            }
        }
        if (t >= fx.dur) {
            fx.t = fx.dur;
            fx.active = false;
            fx.done = true;
        }
    }
    // ── Helpers de dibujo (pixel art escalonado) ──────────────────────────────
    function drawStarSpark(cx, cy, size, col, alpha, rot) {
        if (alpha <= 0 || size <= 0) return;
        const s = Math.max(1, Math.round(size / 4));
        offCtx.save();
        offCtx.translate(Math.round(cx), Math.round(cy));
        if (rot) offCtx.rotate(rot);
        offCtx.fillStyle = rgb(col[0], col[1], col[2], alpha);
        offCtx.fillRect(-s * 0.65, -s * 2.4, s * 1.3, s * 4.8);
        offCtx.fillRect(-s * 2.4, -s * 0.65, s * 4.8, s * 1.3);
        offCtx.fillStyle = rgb(255, 255, 255, alpha * 0.9);
        offCtx.fillRect(-s * 0.35, -s * 1.4, s * 0.7, s * 2.8);
        offCtx.fillRect(-s * 1.4, -s * 0.35, s * 2.8, s * 0.7);
        offCtx.restore();
    }

    function drawStreak(x0, y0, x1, y1, w, col, alpha) {
        if (alpha <= 0) return;
        offCtx.save();
        offCtx.lineCap = 'round';
        offCtx.strokeStyle = rgb(col[0], col[1], col[2], 0.32 * alpha);
        offCtx.lineWidth = w * 2.3;
        offCtx.beginPath(); offCtx.moveTo(x0, y0); offCtx.lineTo(x1, y1); offCtx.stroke();
        offCtx.strokeStyle = rgb(col[0], col[1], col[2], 0.85 * alpha);
        offCtx.lineWidth = w;
        offCtx.beginPath(); offCtx.moveTo(x0, y0); offCtx.lineTo(x1, y1); offCtx.stroke();
        offCtx.strokeStyle = rgb(255, 255, 255, 0.95 * alpha);
        offCtx.lineWidth = Math.max(1, w * 0.4);
        offCtx.beginPath(); offCtx.moveTo(x0, y0); offCtx.lineTo(x1, y1); offCtx.stroke();
        offCtx.restore();
    }

    // Tajo en media luna de bloques (estilo pixel art) que barre de a0 a a1
    function drawSlashArc(cx, cy, radius, a0, a1, width, t, col, alpha, pal) {
        if (alpha <= 0 || t <= 0 || t >= 1.02) return;
        const sweep = a1 - a0;
        const prog = clamp01(easeOut(t));
        if (prog <= 0.01) return;
        const head = a0 + sweep * prog;
        const tail = a0 + sweep * Math.max(0, prog - 0.92);
        const steps = Math.max(8, Math.round(Math.abs(head - tail) / 0.11));
        const glow = (pal && pal.glow) ? pal.glow : col;
        offCtx.save();
        for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const ang = tail + (head - tail) * u;
            const sz = Math.max(1.5, width * 0.72 * (0.28 + 0.72 * u));
            const rr = radius - width * 0.4 * (1 - u);
            const bx = Math.round(cx + Math.cos(ang) * rr);
            const by = Math.round(cy + Math.sin(ang) * rr);
            const fade = alpha * (0.30 + 0.70 * u);
            offCtx.fillStyle = rgb(glow[0], glow[1], glow[2], 0.46 * fade);
            offCtx.fillRect(bx - sz * 1.55, by - sz * 1.55, sz * 3.1, sz * 3.1);
            offCtx.fillStyle = rgb(col[0], col[1], col[2], 0.94 * fade);
            offCtx.fillRect(bx - sz, by - sz, sz * 2, sz * 2);
            if (u > 0.5) {
                offCtx.fillStyle = rgb(255, 255, 255, 0.95 * fade * ((u - 0.5) / 0.5));
                const cs = Math.max(1, sz * 0.45);
                offCtx.fillRect(bx - cs, by - cs, cs * 2, cs * 2);
            }
        }
        const hx = cx + Math.cos(head) * radius, hy = cy + Math.sin(head) * radius;
        if (t < 0.92) drawStarSpark(hx, hy, Math.max(8, width * 1.3), [255, 255, 255], alpha * (1 - t * 0.5), head);
        offCtx.restore();
    }

    function drawImpactBurst(cx, cy, k, pal, crit) {
        if (k <= 0 || k >= 1) return;
        const kn = clamp01(k);
        const grow = easeOut(kn);
        const fade = 1 - kn;
        const col = crit ? [255, 224, 120] : (pal ? pal.light : [255, 240, 210]);
        const glow = crit ? [255, 170, 50] : (pal ? pal.glow : [255, 160, 90]);
        const cxr = Math.round(cx), cyr = Math.round(cy);
        offCtx.save();
        const r = 10 + grow * (crit ? 46 : 36);
        drawRadialGlow(cxr, cyr, r * 1.35, glow[0], glow[1], glow[2], 0.55 * fade);
        offCtx.fillStyle = rgb(255, 255, 255, 0.92 * fade);
        offCtx.fillRect(Math.round(cxr - r * 0.32), Math.round(cyr - r * 0.32), Math.round(r * 0.64), Math.round(r * 0.64));
        const n = crit ? 14 : 10;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + 0.35;
            const len = (crit ? 68 : 50) * grow * (i % 2 === 0 ? 1 : 0.62);
            const segs = 4;
            for (let s = 1; s <= segs; s++) {
                const u = s / segs;
                const rr = r * 0.35 + len * u;
                const sz = Math.max(1, Math.round((crit ? 5 : 4) * (1 - u * 0.55)));
                const sx = Math.round(cxr + Math.cos(a) * rr), sy = Math.round(cyr + Math.sin(a) * rr);
                offCtx.fillStyle = rgb(col[0], col[1], col[2], 0.95 * fade);
                offCtx.fillRect(sx - sz, sy - sz, sz * 2, sz * 2);
                if (u < 0.72) {
                    offCtx.fillStyle = rgb(255, 255, 255, 0.75 * fade);
                    offCtx.fillRect(sx - sz * 0.4, sy - sz * 0.4, sz * 0.8, sz * 0.8);
                }
            }
        }
        drawShockRing(cxr, cyr, crit ? 84 : 66, crit ? 72 : 56, kn, col, 0.85);
        if (crit) drawShockRing(cxr, cyr, 54, 48, clamp01(kn * 1.25), [255, 255, 255], 0.7);
        offCtx.restore();
    }

    function drawShockRing(cx, cy, rx, ry, k, col, alpha) {
        if (k <= 0 || k >= 1 || alpha <= 0) return;
        const grow = easeOut(k);
        const fade = Math.pow(1 - k, 1.25) * alpha;
        const crx = rx * (0.25 + 0.9 * grow), cry = ry * (0.25 + 0.9 * grow);
        const thick = Math.max(1.5, 6 * (1 - k));
        offCtx.save();
        offCtx.strokeStyle = rgb(col[0], col[1], col[2], 0.85 * fade);
        offCtx.lineWidth = thick;
        offCtx.beginPath(); offCtx.ellipse(cx, cy, crx, cry, 0, 0, Math.PI * 2); offCtx.stroke();
        offCtx.strokeStyle = rgb(255, 255, 255, 0.55 * fade);
        offCtx.lineWidth = Math.max(1, thick * 0.4);
        offCtx.beginPath(); offCtx.ellipse(cx, cy, crx, cry, 0, 0, Math.PI * 2); offCtx.stroke();
        offCtx.restore();
    }

    function drawMagicCircle(cx, cy, rx, k, pal, alpha, spin) {
        if (k <= 0 || alpha <= 0) return;
        const grow = clamp01(k);
        const rxr = rx * (0.5 + 0.5 * easeOut(grow)), ryr = rxr * 0.34;
        const a = alpha * grow;
        offCtx.save();
        offCtx.fillStyle = rgb(pal.glow[0], pal.glow[1], pal.glow[2], 0.16 * a);
        offCtx.beginPath(); offCtx.ellipse(cx, cy, rxr, ryr, 0, 0, Math.PI * 2); offCtx.fill();
        for (let ringI = 0; ringI < 3; ringI++) {
            const scale = ringI === 0 ? 1 : (ringI === 1 ? 0.72 : 0.42);
            const thick = ringI === 0 ? 2.4 : (ringI === 1 ? 1.8 : 1.4);
            const segs = 44, rxx = rxr * scale, ryy = ryr * scale;
            const col = ringI === 1 ? pal.main : pal.light;
            for (let i = 0; i < segs; i++) {
                const ang = (i / segs) * Math.PI * 2;
                const px = Math.round(cx + Math.cos(ang) * rxx), py = Math.round(cy + Math.sin(ang) * ryy);
                offCtx.fillStyle = rgb(col[0], col[1], col[2], (ringI === 2 ? 0.6 : 0.9) * a);
                offCtx.fillRect(px - thick, py - thick, thick * 2, thick * 2);
            }
        }
        for (let i = 0; i < 8; i++) {
            const ang = spin + i * (Math.PI * 2 / 8);
            const px = Math.round(cx + Math.cos(ang) * rxr * 0.86), py = Math.round(cy + Math.sin(ang) * ryr * 0.86);
            offCtx.fillStyle = rgb(255, 255, 255, 0.8 * a);
            offCtx.fillRect(px - 2, py - 2, 4, 4);
            offCtx.fillStyle = rgb(pal.light[0], pal.light[1], pal.light[2], 0.9 * a);
            offCtx.fillRect(px - 3, py - 1, 6, 2);
        }
        for (let s = 0; s < 2; s++) {
            offCtx.beginPath();
            for (let i = 0; i < 3; i++) {
                const ang = -spin * 1.4 + s * Math.PI / 3 + i * (Math.PI * 2 / 3);
                const px = cx + Math.cos(ang) * rxr * 0.66, py = cy + Math.sin(ang) * ryr * 0.66;
                if (i === 0) offCtx.moveTo(px, py); else offCtx.lineTo(px, py);
            }
            offCtx.closePath();
            offCtx.strokeStyle = rgb(255, 255, 255, 0.35 * a);
            offCtx.lineWidth = 1.2;
            offCtx.stroke();
        }
        offCtx.restore();
    }

    function drawOrb(cx, cy, r, pal, alpha, time) {
        if (r <= 0 || alpha <= 0) return;
        drawRadialGlow(cx, cy, r * 3.0, pal.glow[0], pal.glow[1], pal.glow[2], 0.55 * alpha);
        offCtx.save();
        offCtx.fillStyle = rgb(pal.main[0], pal.main[1], pal.main[2], 0.9 * alpha);
        offCtx.beginPath(); offCtx.arc(cx, cy, r, 0, Math.PI * 2); offCtx.fill();
        offCtx.fillStyle = rgb(pal.light[0], pal.light[1], pal.light[2], 0.95 * alpha);
        offCtx.beginPath(); offCtx.arc(cx - r * 0.18, cy - r * 0.18, r * 0.62, 0, Math.PI * 2); offCtx.fill();
        offCtx.fillStyle = rgb(255, 255, 255, alpha);
        offCtx.beginPath(); offCtx.arc(cx - r * 0.25, cy - r * 0.25, Math.max(1, r * 0.32), 0, Math.PI * 2); offCtx.fill();
        const a = time * 7;
        offCtx.fillStyle = rgb(255, 255, 255, 0.85 * alpha);
        const sx = Math.round(cx + Math.cos(a) * r * 1.5), sy = Math.round(cy + Math.sin(a) * r * 1.5);
        offCtx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
        offCtx.restore();
    }

    function drawBeam(x1, y1, x2, y2, width, pal, alpha) {
        if (alpha <= 0 || width <= 0) return;
        offCtx.save();
        offCtx.lineCap = 'butt';
        const pass = (w, col, al) => {
            offCtx.strokeStyle = rgb(col[0], col[1], col[2], al * alpha);
            offCtx.lineWidth = Math.max(1, w);
            offCtx.beginPath(); offCtx.moveTo(x1, y1); offCtx.lineTo(x2, y2); offCtx.stroke();
        };
        pass(width * 3.2, pal.glow, 0.28);
        pass(width * 1.9, pal.main, 0.85);
        pass(width * 0.95, pal.light, 0.95);
        pass(Math.max(1.5, width * 0.35), [255, 255, 255], 1);
        offCtx.restore();
    }

    function drawLightning(x0, y0, x1, y1, width, col, alpha, seed, amp) {
        if (alpha <= 0) return;
        const segs = 9;
        const dx = x1 - x0, dy = y1 - y0;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / len, ny = dx / len;
        offCtx.save();
        offCtx.lineCap = 'round';
        offCtx.beginPath();
        offCtx.moveTo(x0, y0);
        for (let i = 1; i < segs; i++) {
            const u = i / segs;
            const j = (prand(seed, i) - 0.5) * 2 * amp * Math.sin(u * Math.PI);
            offCtx.lineTo(x0 + dx * u + nx * j, y0 + dy * u + ny * j);
        }
        offCtx.lineTo(x1, y1);
        offCtx.strokeStyle = rgb(col[0], col[1], col[2], 0.55 * alpha);
        offCtx.lineWidth = Math.max(1, width * 2.4);
        offCtx.stroke();
        offCtx.strokeStyle = rgb(255, 255, 255, 0.95 * alpha);
        offCtx.lineWidth = Math.max(1, width * 0.7);
        offCtx.stroke();
        offCtx.restore();
    }

    function drawCrack(cx, cy, k, col, alpha) {
        if (k <= 0 || alpha <= 0) return;
        const grow = easeOut(clamp01(k));
        offCtx.save();
        const branches = 9;
        for (let b = 0; b < branches; b++) {
            const a0 = (b / branches) * Math.PI * 2 + 0.2;
            const segs = 7;
            for (let s = 1; s <= segs; s++) {
                const u = (s / segs) * grow;
                const dist = 96 * u;
                const off = (prand(b, s) - 0.5) * 10 * u;
                const px = Math.round(cx + Math.cos(a0) * dist - Math.sin(a0) * off);
                const py = Math.round(cy + Math.sin(a0) * dist * 0.34 + Math.cos(a0) * off * 0.34);
                const sz = Math.max(1, Math.round(4 * (1 - u * 0.6)));
                offCtx.fillStyle = rgb(col[0], col[1], col[2], 0.9 * alpha);
                offCtx.fillRect(px - sz, py - sz, sz * 2, sz * 2);
                if (s < 4) {
                    offCtx.fillStyle = rgb(255, 255, 255, 0.55 * alpha);
                    offCtx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
                }
            }
        }
        offCtx.restore();
    }

    function drawStunStars(cx, cy, time, alpha) {
        if (alpha <= 0.01) return;
        offCtx.save();
        for (let i = 0; i < 3; i++) {
            const a = time * 3.4 + i * (Math.PI * 2 / 3);
            const px = cx + Math.cos(a) * 26, py = cy + Math.sin(a) * 8;
            const sz = 8 + (Math.sin(a) + 1) * 3;
            drawStarSpark(px, py, sz, [255, 234, 130], alpha, time * 2 + i);
        }
        offCtx.restore();
    }

    function drawDustBurst(cx, cy, k, dir, alpha) {
        if (k <= 0 || k >= 1 || alpha <= 0) return;
        const grow = easeOut(k);
        const fade = 1 - k;
        offCtx.save();
        for (let i = 0; i < 6; i++) {
            const px = Math.round(cx + dir * (10 + grow * (26 + i * 9)));
            const py = Math.round(cy - grow * (6 + (i % 3) * 10) + (i % 2) * 4);
            const sz = Math.max(1, Math.round((5 - i * 0.5) * (0.6 + grow * 0.7)));
            offCtx.fillStyle = rgb(178, 160, 136, (0.55 * fade + (i % 2 ? 0.12 : 0)) * alpha);
            offCtx.fillRect(px - sz, py - sz, sz * 2, sz * 2);
        }
        offCtx.restore();
    }

    function drawSmokePuff(cx, cy, k, col, alpha) {
        if (k <= 0 || k >= 1 || alpha <= 0) return;
        const grow = easeOut(k);
        const fade = (1 - k) * alpha;
        offCtx.save();
        for (let i = 0; i < 8; i++) {
            const ang = i * 0.785 + k * 1.2;
            const dist = 8 + grow * (18 + (i % 3) * 6);
            const px = Math.round(cx + Math.cos(ang) * dist * 0.85), py = Math.round(cy + Math.sin(ang) * dist * 0.6 - grow * 12);
            const r = Math.max(2, Math.round((7 - i * 0.4) * (0.65 + grow * 0.5)));
            offCtx.fillStyle = rgb(col[0], col[1], col[2], 0.72 * fade);
            offCtx.beginPath(); offCtx.arc(px, py, r, 0, Math.PI * 2); offCtx.fill();
            offCtx.fillStyle = rgb(255, 255, 255, 0.14 * fade);
            offCtx.beginPath(); offCtx.arc(px - r * 0.25, py - r * 0.25, r * 0.5, 0, Math.PI * 2); offCtx.fill();
        }
        offCtx.restore();
    }

    function drawBubble(cx, cy, rx, ry, col, alpha, time) {
        if (alpha <= 0.01) return;
        offCtx.save();
        const pulse = 1 + Math.sin(time * 5) * 0.012;
        offCtx.fillStyle = rgb(col[0], col[1], col[2], 0.14 * alpha);
        offCtx.beginPath(); offCtx.ellipse(cx, cy, rx * pulse, ry * pulse, 0, 0, Math.PI * 2); offCtx.fill();
        offCtx.strokeStyle = rgb(col[0], col[1], col[2], 0.85 * alpha);
        offCtx.lineWidth = 2.5;
        offCtx.beginPath(); offCtx.ellipse(cx, cy, rx * pulse, ry * pulse, 0, 0, Math.PI * 2); offCtx.stroke();
        offCtx.strokeStyle = rgb(255, 255, 255, 0.65 * alpha);
        offCtx.lineWidth = 1;
        offCtx.beginPath(); offCtx.ellipse(cx, cy, rx * pulse - 5, ry * pulse - 5, 0, 0, Math.PI * 2); offCtx.stroke();
        for (let i = 0; i < 10; i++) {
            const ang = time * 0.9 + i * (Math.PI * 2 / 10);
            const hx = Math.round(cx + Math.cos(ang) * rx * 0.72), hy = Math.round(cy + Math.sin(ang) * ry * 0.72);
            offCtx.strokeStyle = rgb(210, 240, 255, 0.3 * alpha);
            offCtx.lineWidth = 1;
            offCtx.beginPath();
            for (let s = 0; s < 6; s++) {
                const ha = s * Math.PI / 3 + Math.PI / 6;
                const px = hx + Math.cos(ha) * 7, py = hy + Math.sin(ha) * 7;
                if (s === 0) offCtx.moveTo(px, py); else offCtx.lineTo(px, py);
            }
            offCtx.closePath(); offCtx.stroke();
        }
        offCtx.strokeStyle = rgb(255, 255, 255, 0.75 * alpha);
        offCtx.lineWidth = 3;
        offCtx.beginPath(); offCtx.ellipse(cx, cy, rx * pulse - 9, ry * pulse - 9, 0, -2.5, -1.35); offCtx.stroke();
        offCtx.restore();
    }

    function drawEnemyAura(cx, cy, pal, time, alpha, enraged) {
        if (alpha <= 0.01) return;
        offCtx.save();
        drawRadialGlow(cx, cy + 6, 78 + Math.sin(time * 8) * 5, 255, 80, 50, 0.22 * alpha);
        for (let i = 0; i < 14; i++) {
            const u = ((time * (enraged ? 1.9 : 1.3) + i * 0.137) % 1);
            const px = Math.round(cx + Math.sin(i * 2.1 + time * 2) * (26 + (i % 4) * 5));
            const py = Math.round(cy + 36 - u * 84);
            const h = Math.max(2, Math.round((1 - u) * 14));
            offCtx.fillStyle = rgb(255, 90 + (i % 3) * 30, 40, 0.55 * alpha * (1 - u));
            offCtx.fillRect(px - 2, py - h, 4, h);
            offCtx.fillStyle = rgb(255, 220, 120, 0.5 * alpha * (1 - u));
            offCtx.fillRect(px - 1, py - Math.round(h * 0.6), 2, Math.round(h * 0.5));
        }
        offCtx.restore();
    }

    function drawBreathCone(mouthX, mouthY, reach, progress, fade, time) {
        if (progress <= 0 || fade <= 0) return;
        const len = reach * easeOut(progress);
        const layers = [
            { col: [255, 90, 30], w: 0.62, a: 0.55 },
            { col: [255, 170, 50], w: 0.42, a: 0.75 },
            { col: [255, 240, 160], w: 0.22, a: 0.85 }
        ];
        offCtx.save();
        for (let l = 0; l < layers.length; l++) {
            const L = layers[l];
            offCtx.fillStyle = rgb(L.col[0], L.col[1], L.col[2], L.a * fade);
            offCtx.beginPath();
            offCtx.moveTo(mouthX, mouthY - 5);
            const steps = 10;
            for (let i = 0; i <= steps; i++) {
                const u = i / steps;
                const half = (8 + u * 86) * L.w * (0.85 + 0.15 * Math.sin(time * 26 + i * 1.3 + l));
                offCtx.lineTo(mouthX - len * u, mouthY - half * (0.55 + u * 0.75));
            }
            for (let i = steps; i >= 0; i--) {
                const u = i / steps;
                const half = (8 + u * 86) * L.w * (0.85 + 0.15 * Math.cos(time * 24 + i * 1.1 + l));
                offCtx.lineTo(mouthX - len * u, mouthY + half * (0.5 + u * 0.75));
            }
            offCtx.closePath();
            offCtx.fill();
        }
        offCtx.fillStyle = rgb(255, 255, 230, 0.7 * fade);
        offCtx.beginPath();
        offCtx.moveTo(mouthX, mouthY - 3);
        offCtx.lineTo(mouthX - len * 0.92, mouthY + Math.sin(time * 30) * 6);
        offCtx.lineTo(mouthX, mouthY + 3);
        offCtx.closePath(); offCtx.fill();
        offCtx.restore();
    }

    function drawDashStreaks(x0, x1, yCenter, pal, alpha) {
        if (alpha <= 0) return;
        const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
        if (hi - lo < 4) return;
        const col = (pal && (pal.light || pal.main)) || [255, 255, 255];
        offCtx.save();
        for (let i = 0; i < 6; i++) {
            const yy = Math.round(yCenter - 46 + i * 15 + Math.sin(i * 2.7) * 6);
            const xs = Math.round(lo + (hi - lo) * (0.08 + (i % 3) * 0.14));
            const xe = Math.round(hi);
            const w = 3 + (i % 3) * 2;
            offCtx.fillStyle = rgb(col[0], col[1], col[2], 0.30 * alpha);
            offCtx.fillRect(xs, yy - 1, xe - xs, w);
            offCtx.fillStyle = rgb(255, 255, 255, 0.5 * alpha * (0.5 + 0.5 * Math.sin(i * 1.9)));
            offCtx.fillRect(xs + 6, yy, Math.max(4, Math.round((xe - xs) * 0.5)), Math.max(1, w - 2));
        }
        offCtx.restore();
    }

    function drawSlashX(cx, cy, r, k1, k2, w, pal, alpha) {
        const glow = (pal && pal.glow) ? pal.glow : pal.main;
        const slash = (p, dir, width) => {
            if (p <= 0 || p >= 1.03) return;
            const prog = clamp01(easeOut(p));
            const x0 = cx - dir * r, y0 = cy - r * 0.62;
            const x1 = cx + dir * r, y1 = cy + r * 0.62;
            const steps = 18;
            const maxI = Math.round(steps * prog);
            for (let i = Math.max(0, maxI - 14); i <= maxI; i++) {
                const uu = clamp01(i / steps);
                const taper = Math.sin(uu * Math.PI);
                const sz = Math.max(1, width * 0.5 * (0.35 + 0.65 * taper));
                const px = Math.round(lerp(x0, x1, uu)), py = Math.round(lerp(y0, y1, uu));
                offCtx.fillStyle = rgb(glow[0], glow[1], glow[2], 0.4 * alpha * taper);
                offCtx.fillRect(px - sz * 1.5, py - sz * 1.5, sz * 3, sz * 3);
                offCtx.fillStyle = rgb(pal.light[0], pal.light[1], pal.light[2], 0.95 * alpha * taper);
                offCtx.fillRect(px - sz, py - sz, sz * 2, sz * 2);
                if (i > maxI - 7) {
                    offCtx.fillStyle = rgb(255, 255, 255, 0.95 * alpha * taper);
                    offCtx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
                }
            }
        };
        if (k1 > 0 && k1 < 1) slash(k1, 1, w);
        if (k2 > 0 && k2 < 1) slash(k2, -1, w);
    }

    function drawSpeedLines(yTop, yBot, alpha, col, reverse, seed) {
        if (alpha <= 0.02 || reduceMotion) return;
        offCtx.save();
        const base = Math.floor(animTime * 24);
        for (let i = 0; i < 16; i++) {
            const r1 = prand(seed + base * 0.37, i);
            const r2 = prand(seed + base * 0.37, i + 40);
            const r3 = prand(seed + base * 0.37, i + 80);
            const y = Math.round(yTop + (yBot - yTop) * r1);
            const len = 90 + r2 * 260;
            const speed = 0.5 + r3 * 1.2;
            let x = ((animTime * 1400 * speed + i * 137 + r3 * 400) % (W + len)) - len;
            if (reverse) x = W - x - len;
            const h = 1 + Math.round(r2 * 2);
            offCtx.fillStyle = rgb(col[0], col[1], col[2], alpha * (0.25 + 0.45 * r3));
            offCtx.fillRect(Math.round(x), y, Math.round(len), h);
            offCtx.fillStyle = rgb(255, 255, 255, alpha * 0.3 * r2);
            offCtx.fillRect(Math.round(x + len * 0.55), y, Math.round(len * 0.45), Math.max(1, h - 1));
        }
        offCtx.restore();
    }

    function mageProjectile(fx) {
        const castAt = fx.castAt || (fx.action === 'heavy' ? 0.40 : 0.42);
        const travel = Math.max(0.06, fx.hitAt - castAt);
        const start = mageOrb(fx, castAt + 0.08);   // el bastón ya apunta al soltar el conjuro
        const end = { x: COMBAT_LAYOUT.ex - 6, y: 124 };
        const lift = fx.action === 'heavy' ? 34 : 10;
        return {
            castAt: castAt, travel: travel,
            posAt: function (u) {
                const uu = clamp01(u);
                return { x: lerp(start.x, end.x, uu), y: lerp(start.y, end.y, uu) - Math.sin(uu * Math.PI) * lift };
            }
        };
    }

    // ── Sprite articulado en la rejilla del propio píxel art ──────────────────
    // La pose se compone a la resolución nativa del sprite: el cuerpo por filas y cada pieza (cabeza,
    // brazos, arma, piernas, alas, cola) girando desde su articulación; luego se amplía por un factor
    // entero: sin píxeles girados ni tamaños mezclados, nada «baila».
    // parts va en orden de recorte (la primera se queda los texels que comparta con otra) y se pinta al
    // revés, así que la primera queda encima. rects = [x, y, ancho, alto] en texels del sprite;
    // pivot = articulación; parent = pieza de la que cuelga; back = va detrás del cuerpo.
    // patch = [x, y, ancho, alto, colorX, colorY, pieza]: tapa el hueco que deja un recorte con el color
    // de ese texel (la capa, la túnica), para que al mover la pieza no se vea el fondo a través del cuerpo.
    // idle(tm) = vida en reposo de cada pieza; los ataques se suman encima (heroLimbs / enemyLimbs).
    const RIGS = {
        warrior: {
            size: 64, hip: 47, eyes: [[27, 14, 3, 2], [35, 14, 3, 2]], skin: [27, 16],
            parts: {
                weapon: { parent: 'armR', pivot: [59, 43], rects: [[56, 0, 7, 9], [57, 9, 5, 27], [58, 36, 6, 1], [52, 37, 12, 3], [58, 40, 6, 7], [57, 47, 6, 3], [56, 50, 6, 1]] },
                shield: { pivot: [9, 43], rects: [[5, 31, 9, 3], [2, 34, 14, 4], [0, 38, 17, 11], [2, 49, 14, 4], [4, 53, 10, 3]] },
                armR: { pivot: [51, 32], rects: [[47, 33, 11, 12], [50, 45, 8, 6]] },
                head: { pivot: [32, 20], rects: [[17, 0, 31, 19], [20, 19, 24, 2]] },
                legL: { pivot: [23, 47], rects: [[18, 47, 10, 8], [16, 55, 12, 4], [13, 59, 15, 4]] },
                legR: { pivot: [41, 47], rects: [[36, 47, 10, 8], [36, 55, 12, 4], [36, 59, 15, 4]] }
            },
            patch: [[47, 33, 7, 18, 49, 53], [8, 31, 9, 14, 54, 36], [8, 45, 9, 11, 49, 53], [20, 17, 24, 4, 30, 22], [16, 47, 12, 14, 31, 52], [36, 47, 12, 14, 31, 52]],
            idle: function (tm) {
                const a = Math.sin(tm * 1.7) * 0.07;
                return { armR: { rot: a }, weapon: { rot: Math.sin(tm * 1.1) * 0.05 - a }, shield: { dy: Math.sin(tm * 1.7 + 1) > 0.5 ? -1 : 0 } };
            }
        },
        mage: {
            size: 64, hem: true,
            parts: {
                weapon: { parent: 'armR', pivot: [54, 44], rects: [[49, 4, 13, 15], [52, 17, 5, 8], [53, 25, 4, 37], [52, 53, 1, 3]] },
                armR: { pivot: [46, 27], rects: [[42, 25, 11, 15], [44, 40, 9, 9]] },
                armL: { pivot: [17, 27], rects: [[8, 25, 14, 18], [10, 43, 9, 7]] },
                head: { pivot: [32, 21], rects: [[14, 0, 35, 20], [24, 20, 16, 6], [26, 26, 13, 6], [29, 32, 8, 5]] }
            },
            patch: [[42, 25, 11, 24, 40, 45], [8, 25, 14, 25, 24, 45], [24, 20, 16, 17, 40, 45]],
            idle: function (tm) {
                const a = Math.sin(tm * 1.3) * 0.07;
                return { armR: { rot: a }, weapon: { rot: Math.sin(tm * 0.9) * 0.06 - a }, armL: { rot: Math.sin(tm * 1.3 + 2) * 0.08 }, head: { rot: Math.sin(tm * 0.8) * 0.05 } };
            }
        },
        rogue: {
            size: 64, hip: 50, eyes: [[27, 17, 4, 2], [33, 17, 4, 2]], skin: [28, 19],
            parts: {
                weapon: { parent: 'armR', pivot: [54, 45], rects: [[51, 46, 8, 2], [52, 48, 6, 13]] },
                offhand: { parent: 'armL', pivot: [9, 45], rects: [[5, 46, 8, 2], [6, 48, 6, 13]] },
                armR: { pivot: [50, 29], rects: [[45, 27, 11, 14], [48, 41, 9, 5]] },
                armL: { pivot: [13, 29], rects: [[8, 27, 11, 14], [7, 41, 9, 5]] },
                head: { pivot: [32, 23], rects: [[17, 0, 31, 21], [22, 21, 24, 3]] },
                legL: { pivot: [22, 50], rects: [[18, 50, 10, 5], [16, 55, 12, 4], [12, 59, 17, 4]] },
                legR: { pivot: [41, 50], rects: [[36, 50, 10, 5], [36, 55, 12, 4], [35, 59, 17, 4]] }
            },
            patch: [[22, 21, 24, 3, 30, 24], [16, 50, 12, 10, 31, 52], [36, 50, 12, 10, 31, 52]],
            idle: function (tm) {
                const a = Math.sin(tm * 2.2) * 0.09;
                return { armR: { rot: -a }, armL: { rot: a }, weapon: { rot: Math.sin(tm * 2.2 + 1) * 0.16 + a }, offhand: { rot: -Math.sin(tm * 2.2 + 1) * 0.16 - a } };
            }
        },
        rat: {
            size: 32,
            parts: {
                tail: { pivot: [27, 19], rects: [[27, 12, 5, 8], [26, 16, 1, 3]] },
                head: { pivot: [13, 16], rects: [[5, 2, 14, 9], [0, 11, 14, 10], [2, 21, 3, 1]] },
                legL: { pivot: [9, 27], rects: [[5, 27, 8, 4]] },
                legR: { pivot: [19, 27], rects: [[15, 27, 8, 4]] }
            },
            patch: [[0, 11, 14, 10, 18, 24]],
            idle: function (tm) {
                const s = Math.sin(tm * 6.4);
                return { tail: { rot: Math.sin(tm * 3.1) * 0.4 }, head: { rot: Math.sin(tm * 3.2) * 0.08, dy: s > 0.7 ? 1 : 0 }, legL: { dy: s > 0.5 ? -1 : 0 }, legR: { dy: s < -0.5 ? -1 : 0 } };
            }
        },
        goblin: {
            size: 32,
            parts: {
                weapon: { pivot: [28, 21], rects: [[27, 4, 3, 13], [26, 13, 1, 4], [25, 17, 7, 2], [26, 19, 4, 6]] },
                armL: { pivot: [8, 18], rects: [[4, 17, 6, 13]] },
                head: { pivot: [16, 16], rects: [[0, 2, 27, 15], [29, 4, 3, 4]] },
                legL: { pivot: [13, 28], rects: [[9, 28, 7, 4]] },
                legR: { pivot: [19, 28], rects: [[16, 28, 7, 4]] }
            },
            patch: [[27, 5, 2, 4, 31, 6, 'head']],   // el trozo de oreja que tapaba la daga
            idle: function (tm) {
                const s = Math.sin(tm * 3.3);
                return { weapon: { rot: Math.sin(tm * 3.3 + 0.6) * 0.16 }, armL: { rot: 0.2 + Math.sin(tm * 3.3 + 1.2) * 0.3 }, head: { rot: Math.sin(tm * 1.65) * 0.08 }, legL: { dy: s > 0.5 ? -1 : 0 }, legR: { dy: s < -0.5 ? -1 : 0 } };
            }
        },
        skeleton: {
            size: 32,
            parts: {
                weapon: { parent: 'armR', pivot: [27, 23], rects: [[25, 6, 5, 10], [26, 16, 3, 4], [26, 20, 5, 2], [26, 22, 4, 3]] },
                jaw: { parent: 'head', pivot: [16, 13], rects: [[9, 13, 15, 3]] },
                armR: { pivot: [23, 18], rects: [[21, 16, 5, 6], [22, 22, 4, 3], [22, 25, 6, 3]] },
                armL: { pivot: [8, 18], rects: [[5, 16, 6, 6], [5, 22, 5, 7]] },
                head: { pivot: [16, 15], rects: [[7, 0, 18, 16]] },
                legL: { pivot: [14, 28], rects: [[11, 28, 5, 4]] },
                legR: { pivot: [18, 28], rects: [[16, 28, 6, 4]] }
            },
            patch: [[9, 13, 15, 3, 12, 8, 'head']],
            idle: function (tm) {
                const a = Math.sin(tm * 2.1 + 2) * 0.1;
                return {
                    head: { rot: Math.sin(tm * 4.2) * 0.08 }, jaw: { dy: Math.sin(tm * 1.3) > 0.5 && Math.sin(tm * 19) > 0 ? 1 : 0 },
                    armL: { rot: Math.sin(tm * 2.1) * 0.24 }, armR: { rot: a }, weapon: { rot: Math.sin(tm * 1.4) * 0.09 - a }
                };
            }
        },
        orc: {
            size: 32,
            parts: {
                weapon: { parent: 'armR', pivot: [28, 25], rects: [[22, 4, 7, 2], [24, 6, 8, 7], [28, 13, 1, 14]] },
                armR: { pivot: [26, 22], rects: [[24, 23, 6, 9]] },
                armL: { pivot: [5, 22], rects: [[1, 23, 7, 9]] },
                head: { pivot: [16, 17], rects: [[7, 2, 17, 13], [10, 15, 13, 3], [11, 18, 2, 1], [20, 18, 2, 1]] },
                legL: { pivot: [12, 27], rects: [[8, 27, 8, 5]] },
                legR: { pivot: [19, 27], rects: [[16, 27, 8, 5]] }
            },
            // El mango del hacha va detrás del brazo y solo asoma un texel: se engorda y se tapa su hueco
            patch: [[27, 13, 1, 14, 28, 14, 'weapon'], [28, 23, 1, 4, 26, 24, 'armR'], [28, 13, 1, 10, 26, 18], [10, 15, 13, 4, 12, 20]],
            idle: function (tm) {
                const b = Math.sin(tm * 1.9);
                return { head: { dy: b > 0.4 ? 1 : 0 }, armL: { rot: b * 0.12 }, armR: { rot: -b * 0.08 }, weapon: { rot: b * 0.08 + Math.sin(tm * 0.9) * 0.07 } };
            }
        },
        dragon: {
            size: 32,
            parts: {
                tail: { pivot: [24, 28], rects: [[30, 16, 2, 5], [26, 21, 6, 4], [26, 25, 5, 2], [24, 27, 6, 1], [22, 28, 7, 3]] },
                head: { pivot: [16, 15], rects: [[7, 0, 19, 11], [9, 11, 15, 1], [10, 12, 13, 1], [11, 13, 11, 1], [12, 14, 9, 1], [13, 15, 7, 1]] },
                wingL: { back: true, pivot: [12, 15], rects: [[0, 3, 13, 13], [1, 16, 10, 7]] },
                wingR: { back: true, pivot: [20, 15], rects: [[20, 3, 12, 13], [22, 16, 9, 1], [26, 17, 5, 4]] }
            },
            idle: function (tm) {
                const f = Math.sin(tm * 4.2 + Math.sin(tm * 4.2) * 0.6);   // baja el ala más deprisa de lo que la sube
                return { wingL: { rot: f * 0.32 }, wingR: { rot: -f * 0.32 }, tail: { rot: Math.sin(tm * 2.1 + 1) * 0.22 }, head: { rot: Math.sin(tm * 1.05) * 0.06, dy: Math.sin(tm * 4.2 + 2) > 0.4 ? 1 : 0 } };
            }
        },
        none: { parts: {}, idle: function () { return {}; } }
    };

    const _rigLayers = new Map();
    function getRigLayers(sprite, rigName) {
        const key = _getSpriteKey(sprite) + '|' + rigName;
        let layers = _rigLayers.get(key);
        if (layers) return layers;
        const src = getSpriteCanvas(sprite), rig = RIGS[rigName];
        const blank = () => { const c = document.createElement('canvas'); c.width = sprite.width; c.height = sprite.height; return c; };
        const body = blank(), bc = body.getContext('2d');
        bc.drawImage(src, 0, 0);
        const parts = {};
        for (const name in rig.parts) {
            const pc = blank(), pg = pc.getContext('2d');
            for (const r of rig.parts[name].rects) {
                pg.drawImage(body, r[0], r[1], r[2], r[3], r[0], r[1], r[2], r[3]);
                bc.clearRect(r[0], r[1], r[2], r[3]);
            }
            parts[name] = pc;
        }
        // Parche = silueta original dentro del rectángulo, teñida, y pintada solo donde la capa quedó vacía
        const tmp = blank(), tg = tmp.getContext('2d');
        for (const q of rig.patch || []) {
            const col = sprite.pixels[q[5] * sprite.width + q[4]];
            tg.globalCompositeOperation = 'source-over';
            tg.clearRect(0, 0, tmp.width, tmp.height);
            tg.drawImage(src, q[0], q[1], q[2], q[3], q[0], q[1], q[2], q[3]);
            tg.globalCompositeOperation = 'source-in';
            tg.fillStyle = rgb(col.r, col.g, col.b);
            tg.fillRect(q[0], q[1], q[2], q[3]);
            const dst = (q[6] ? parts[q[6]] : body).getContext('2d');
            dst.globalCompositeOperation = 'destination-over';
            dst.drawImage(tmp, 0, 0);
            dst.globalCompositeOperation = 'source-over';
        }
        if (_rigLayers.size >= 48) _rigLayers.delete(_rigLayers.keys().next().value);
        layers = { body: body, parts: parts };
        _rigLayers.set(key, layers);
        return layers;
    }

    // Giro y estirón cuantizados a texels enteros: por debajo de medio paso la pose no cambia.
    function snapPose(p, sw, sh) {
        const step = 2 / Math.max(sw, sh);
        return {
            rot: Math.round((p.rot || 0) / step) * step,
            sx: Math.round((p.sx || 1) * sw) / sw,
            sy: Math.round((p.sy || 1) * sh) / sh
        };
    }

    const _stageA = document.createElement('canvas'), _stageB = document.createElement('canvas');

    // opts: { alpha, tint: [r,g,b] (silueta entera), flash: [r,g,b,a] (destello encima) }
    function drawSpriteFlexOn(c, sprite, pivotX, pivotY, offX, offY, w, h, pose, opts) {
        if (!sprite || !sprite.pixels) return;
        const sw = sprite.width, sh = sprite.height;
        if (!sw || !sh || !getSpriteCanvas(sprite)) return;
        const p = pose || {}, o = opts || {};
        const px = Math.max(1, Math.round(w / sw));           // píxeles de pantalla por texel: siempre entero
        const rigName = (RIGS[p.rig] && RIGS[p.rig].size === sw) ? p.rig : 'none', rig = RIGS[rigName];
        const layers = getRigLayers(sprite, rigName);
        const q = snapPose(p, sw, sh);
        // Con rodillas, encogerse es flexionarlas: baja el torso y se acortan las piernas, en vez de aplastar el sprite entero
        const legLen = rig.hip ? sh - 2 - rig.hip : 0;
        const crouch = rig.hip && q.sy < 1 ? Math.min(Math.round((1 - q.sy) * sh * 0.5), Math.floor(legLen / 3)) : 0;
        if (rig.hip && q.sy < 1) { q.sx = 1; q.sy = 1; }
        const M = sw, AW = sw + 2 * M, AH = sh + 2 * M, S = Math.max(sw, sh) * 3, half = S >> 1;
        const A = _stageA, B = _stageB;
        if (A.width < AW || A.height < AH) { A.width = Math.max(A.width, AW); A.height = Math.max(A.height, AH); }
        if (B.width < S) { B.width = S; B.height = S; }
        const a = A.getContext('2d'), b = B.getContext('2d');

        // Paso 1: filas del cuerpo con desplazamientos enteros (copia exacta) y piezas desde su articulación
        a.setTransform(1, 0, 0, 1, 0, 0);
        a.clearRect(0, 0, AW, AH);
        a.imageSmoothingEnabled = false;
        const lean = (p.lean || 0) / px, bend = (p.bend || 0) / px, step = (p.step || 0) / px;
        const wAmp = p.waveAmp ? p.waveAmp / px : (rig.hem ? 1 : 0), wave = p.waveAmp ? (p.wave || 0) : animTime * 2.6;
        const rowDx = function (y) {
            const u = y / (sh - 1);
            let dx = lean * Math.pow(u, 1.15) + bend * Math.sin(u * Math.PI);
            if (u > 0.68) dx += step * ((u - 0.68) / 0.32);
            // La onda mueve el bajo de la túnica, o el torso si hay piernas: los pies no resbalan
            if (wAmp) dx += Math.sin(wave - u * 4.6) * wAmp * (rig.hem ? Math.max(0, (u - 0.78) / 0.22) : Math.sin(u * Math.PI));
            return Math.round(dx);
        };
        const chest = Math.round(sh * 0.58), br = p.breathe ? 1 : 0, hip = rig.hip || sh;
        const rowDy = function (y) { return (y < chest ? br : 0) + (y < hip ? crouch : 0); };
        const tp = p.parts || rig.idle(animTime + (p.seed || 0));
        // Zancada: cada pierna gira desde la cadera y se levanta al adelantarse
        const wk = rig.parts.legL ? clamp01(p.walkAmp || 0) : 0, ph = p.walk || 0;
        const stride = -Math.sin(ph) * 0.6 * wk, lift = Math.cos(ph) * 2 * wk;
        // Deja el lienzo en el sistema de la pieza: primero el de aquella de la que cuelga
        const place = function (name) {
            const def = rig.parts[name], pv = def.pivot, t = tp[name] || {}, leg = name === 'legL' ? 1 : (name === 'legR' ? -1 : 0);
            if (def.parent) place(def.parent); else a.translate(M + rowDx(pv[1]), M + rowDy(pv[1]));
            const r = Math.round(((t.rot || 0) + leg * stride) * 16) / 16;
            a.translate(pv[0] + 0.5 + Math.round(t.dx || 0), pv[1] + 0.5 + Math.round((t.dy || 0) - (leg ? Math.max(0, leg * lift) : 0)) + (leg ? crouch : 0));
            if (r) a.rotate(r);
            if (leg && crouch) a.scale(1, (legLen - crouch) / legLen);
            a.translate(-pv[0] - 0.5, -pv[1] - 0.5);
        };
        const blink = rig.eyes && ((animTime + (p.seed || 0) * 1.7) % 3.7) < 0.13;
        const paint = function (back) {
            for (const name of Object.keys(rig.parts).reverse()) {
                if (!!rig.parts[name].back !== back) continue;
                a.save();
                place(name);
                a.drawImage(layers.parts[name], 0, 0);
                if (blink && name === 'head') {
                    const sk = sprite.pixels[rig.skin[1] * sw + rig.skin[0]];
                    a.fillStyle = rgb(sk.r, sk.g, sk.b);
                    for (const e of rig.eyes) a.fillRect(e[0], e[1], e[2], e[3]);
                }
                a.restore();
            }
        };
        paint(true);
        for (let y = sh - 1; y >= 0; y--) a.drawImage(layers.body, 0, y, sw, 1, M + rowDx(y), M + y + rowDy(y), sw, 1);
        paint(false);

        // Paso 2: giro y estirón del conjunto, todavía en texels
        b.setTransform(1, 0, 0, 1, 0, 0);
        b.globalCompositeOperation = 'source-over';
        b.clearRect(0, 0, S, S);
        b.imageSmoothingEnabled = false;
        b.translate(half, half);
        if (q.rot) b.rotate(q.rot);
        if (q.sx !== 1 || q.sy !== 1) b.scale(q.sx, q.sy);
        // Los pies quedan donde los pedía el llamador aunque el tamaño se redondee a un múltiplo entero
        const left = Math.round(offX / px) - (sw >> 1), top = Math.round((offY + h / 2) / px) - sh;
        b.drawImage(A, 0, 0, AW, AH, left - M, top - M, AW, AH);
        const tintStage = function (col) {
            b.setTransform(1, 0, 0, 1, 0, 0);
            b.globalCompositeOperation = 'source-atop';
            b.fillStyle = rgb(col[0], col[1], col[2]);
            b.fillRect(0, 0, S, S);
            b.globalCompositeOperation = 'source-over';
        };
        if (o.tint) tintStage(o.tint);

        // Paso 3: ampliación entera con el pivote en la rejilla del texel
        const X = Math.round(pivotX / px) * px - half * px, Y = Math.round(pivotY / px) * px - half * px;
        c.save();
        c.imageSmoothingEnabled = false;
        c.globalAlpha = clamp01(o.alpha === undefined ? (p.alpha === undefined ? 1 : p.alpha) : o.alpha);
        c.drawImage(B, 0, 0, S, S, X, Y, S * px, S * px);
        if (o.flash && o.flash[3] > 0.02) {
            tintStage(o.flash);
            c.globalAlpha = clamp01(o.flash[3]);
            c.drawImage(B, 0, 0, S, S, X, Y, S * px, S * px);
        }
        c.restore();
    }

    function drawSpriteFlex(sprite, pivotX, pivotY, offX, offY, w, h, pose, opts) {
        drawSpriteFlexOn(offCtx, sprite, pivotX, pivotY, offX, offY, w, h, pose, opts);
    }

    // ── Poses: respiración, carreras, saltos, tajos y golpes ──────────────────
    // En reposo solo respira (el pecho baja un texel) y parpadea: nada de giros ni estirones continuos.
    function idlePose(seed) {
        return {
            rot: 0, sx: 1, sy: 1, lean: 0, bend: 0, step: 0, wave: 0, waveAmp: 0,
            breathe: Math.sin(animTime * 2.1 + seed) > 0.25, seed: seed,
            dx: 0, dy: 0, alpha: 1, vis: true, charge: 0, ghosts: 0
        };
    }

    const HERO_RIGS = ['warrior', 'mage', 'rogue'];
    // Ataque de exhibición (título, selección y miniaturas) con la misma articulación que el combate:
    // el guerrero descarga la espada, el mago alza el bastón y el pícaro lanza las dos dagas.
    function showcasePose(ci, seed, strike, lunge) {
        const pose = idlePose(seed), late = Math.max(0, strike - 0.25) / 0.75;
        const parts = pose.parts = RIGS[pose.rig = HERO_RIGS[ci]].idle(animTime + seed);
        pose.lean = 6 * strike;
        pose.walk = lunge * 0.35;
        pose.walkAmp = strike > 0.03 && ci !== 1 ? 1 : 0;
        if (strike > 0.03) pose.breathe = false;
        if (ci === 0) { wield(parts, 'armR', 'weapon', -0.9 * strike, 1.9 * strike); limb(parts, 'shield', 0.3 * strike, -3 * strike, strike); }
        else if (ci === 1) { wield(parts, 'armR', 'weapon', -1.1 * strike, 0.5 * strike); limb(parts, 'armL', 1.6 * strike); }
        else { wield(parts, 'armR', 'weapon', -1.45 * strike, -1.5 * strike); wield(parts, 'armL', 'offhand', -1.3 * late, -1.5 * late); }
        return pose;
    }

    // Centro en pantalla del orbe del bastón del mago, siguiendo brazo y arma: de ahí nace su magia.
    // Hombro en (46,27), empuñadura a (8,17) de él y orbe 32 texels por encima; el sprite se pinta a 2 px por texel.
    function mageOrb(fx, t) {
        const p = playerPoseAt(fx, t), a = p.parts.armR.rot, w = a + p.parts.weapon.rot;
        const x = 46 + 8 * Math.cos(a) - 17 * Math.sin(a) + 32 * Math.sin(w), y = 27 + 8 * Math.sin(a) + 17 * Math.cos(a) - 32 * Math.cos(w);
        return { x: COMBAT_LAYOUT.px - 64 + 2 * x + p.dx, y: 72 + 2 * y + p.dy };
    }

    // Suma un giro (rad) y un desplazamiento (texels) a una pieza de la pose
    function limb(parts, name, rot, dx, dy) {
        const q = parts[name] || (parts[name] = {});
        q.rot = (q.rot || 0) + rot; q.dx = (q.dx || 0) + (dx || 0); q.dy = (q.dy || 0) + (dy || 0);
    }
    // Brazo y arma con ángulos absolutos (0 = como en el sprite): el arma cuelga de la mano y gira lo que le falte
    function wield(parts, arm, weapon, armRot, bladeRot) { limb(parts, arm, armRot); limb(parts, weapon, bladeRot - armRot); }

    // Brazos, arma, cabeza y piernas del héroe, sumados a su reposo: anticipación (up), descarga con rebote (hold)
    // y recogida. Giro negativo = el brazo sube por delante, hacia el enemigo.
    function heroLimbs(p, fx, t, hurt) {
        const cls = fx.cls, action = fx.action, hitAt = fx.hitAt;
        const parts = p.parts = RIGS[cls].idle(animTime + p.seed);
        if (action === 'defend') {
            const k = p.charge;
            if (cls === 'warrior') { limb(parts, 'shield', -0.12 * k, 9 * k, -5 * k); wield(parts, 'armR', 'weapon', -0.2 * k, 0.6 * k); limb(parts, 'head', 0, k, 2 * k); }
            else if (cls === 'rogue') { wield(parts, 'armR', 'weapon', 0.8 * k, 2.5 * k); wield(parts, 'armL', 'offhand', -0.8 * k, -2.5 * k); limb(parts, 'head', 0, 0, 2 * k); }
            else { wield(parts, 'armR', 'weapon', -0.7 * k, 0.15 * k); limb(parts, 'armL', -0.9 * k); limb(parts, 'head', 0.06 * k, 0, k); }
            limb(parts, 'legL', 0.18 * k); limb(parts, 'legR', -0.18 * k);
        } else if (cls === 'mage') {
            const castAt = fx.castAt, s = easeOutBack(phase(t, castAt - 0.05, 0.12));
            const up = easeOut(phase(t, 0, castAt)) * (1 - Math.min(1, s)), hold = s * (1 - easeInOut(phase(t, hitAt + 0.1, 0.3)));
            if (action === 'skill') {            // canaliza con los dos brazos en alto y descarga el bastón
                wield(parts, 'armR', 'weapon', -2.3 * up - 1.1 * hold, -0.25 * up + 0.9 * hold);
                limb(parts, 'armL', 2.3 * up + 0.7 * hold);
            } else if (action === 'heavy') {     // voltea el bastón antes de lanzar el orbe por alto
                const spin = easeInOut(phase(t, 0.04, castAt - 0.08));
                wield(parts, 'armR', 'weapon', -1.4 * up - 1.2 * hold, (spin < 1 ? spin * Math.PI * 2 : 0) + 0.8 * hold);
                limb(parts, 'armL', 1.2 * up - 0.9 * hold);
            } else {                             // recoge el bastón y lo lanza apuntando con el orbe
                wield(parts, 'armR', 'weapon', -0.9 * up - 1.1 * hold, -0.35 * up + 0.8 * hold);
                limb(parts, 'armL', 0.5 * up - hold);
            }
            limb(parts, 'head', -0.1 * up + 0.08 * hold, 0, hold - up);
        } else {
            const heavy = action === 'heavy', s = easeOutBack(phase(t, hitAt - 0.07, 0.1));
            const up = easeOut(phase(t, 0, heavy ? 0.16 : 0.1)) * (1 - Math.min(1, s)), hold = s * (1 - easeInOut(phase(t, hitAt + 0.2, 0.28)));
            if (cls === 'rogue') {
                const dir = action === 'attack' ? 1 : -1;      // el golpe por la espalda apuñala hacia la izquierda
                const hold2 = easeOutBack(phase(t, hitAt + 0.02, 0.08)) * (1 - easeInOut(phase(t, hitAt + 0.2, 0.28)));
                wield(parts, 'armR', 'weapon', dir * (0.5 * up - 1.45 * hold), -dir * 1.5 * hold);
                wield(parts, 'armL', 'offhand', dir * (0.7 * up - 1.3 * hold2), -dir * 1.5 * hold2);
            } else if (action === 'skill') {     // embestida con la espada en ristre y el escudo por delante
                wield(parts, 'armR', 'weapon', -0.3 * up - 1.3 * hold, 0.9 * up + 1.57 * hold);
                limb(parts, 'shield', 0, 4 * (up + hold), -3 * (up + hold));
            } else {                             // tajo desde encima de la cabeza
                wield(parts, 'armR', 'weapon', -(heavy ? 3.0 : 2.6) * up - 0.8 * hold, -(heavy ? 1.1 : 0.7) * up + (heavy ? 1.7 : 1.9) * hold);
                limb(parts, 'shield', 0.3 * hold, 2 * up - 3 * hold, hold - 2 * up);
            }
            limb(parts, 'head', 0, 2 * hold - up, hold);
            // Salto del golpe pesado del guerrero: rodillas recogidas en el aire; al descargar, zancada a fondo
            const air = heavy && cls === 'warrior' ? phase(t, 0.16, 0.08) * (1 - phase(t, hitAt - 0.04, 0.06)) : 0;
            limb(parts, 'legL', 0.45 * hold + 0.5 * air, 0, -3 * air);
            limb(parts, 'legR', -0.4 * hold - 0.35 * air, 0, -2 * air);
        }
        if (hurt) {      // el golpe le echa atrás la cabeza y le abre los brazos
            limb(parts, 'head', -0.22 * hurt, -2 * hurt);
            limb(parts, 'armR', -0.5 * hurt);
            limb(parts, cls === 'warrior' ? 'shield' : 'armL', 0.4 * hurt, -2 * hurt);
            limb(parts, 'legL', 0.25 * hurt);
        }
    }

    function playerPoseAt(fx, t) {
        const p = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, vis: true, charge: 0, ghosts: 0, lean: 0, bend: 0, step: 0, wave: 0, waveAmp: 0 };
        if (!fx) return p;
        const cls = fx.cls, action = fx.action, hitAt = fx.hitAt, pDur = fx.pDur;

        if (action === 'defend') {
            const k = easeOut(phase(t, 0.02, 0.22));
            p.sy = 1 - 0.09 * k; p.sx = 1 + 0.06 * k; p.dx = -7 * k; p.rot = -0.03 * k; p.charge = k;
            p.lean = -3 * k; p.bend = 4 * k;
            p.sy *= 1 + 0.012 * Math.sin(animTime * 9) * k;
        } else if (cls === 'warrior') {
            if (action === 'attack') {
                if (t < 0.13) { const k = easeOut(t / 0.13); p.dx = -24 * k; p.rot = -0.16 * k; p.sx = 1 + 0.07 * k; p.sy = 1 - 0.08 * k; p.lean = -8 * k; p.bend = 4 * k; p.charge = k; }
                else if (t < hitAt) { const k = easeOut((t - 0.13) / (hitAt - 0.13)); p.dx = lerp(-24, 332, k); p.rot = lerp(-0.16, 0.2, k); p.sx = 1.12; p.sy = 0.9; p.lean = 20; p.bend = -6; p.step = k * 13; p.charge = 1; p.ghosts = k; }
                else if (t < hitAt + 0.2) { const k = phase(t, hitAt, 0.2); const s = Math.sin(k * Math.PI); p.dx = 332 + 16 * easeOut(k); p.rot = 0.2 + 0.16 * s; p.sx = 1 + 0.05 * s; p.sy = 1 - 0.05 * s; p.charge = 1; p.lean = 6 * (1 - k * 0.5); p.bend = -3 * (1 - k); }
                else { const k = easeInOut(phase(t, hitAt + 0.2, Math.max(0.01, pDur - hitAt - 0.2))); p.dx = lerp(348, 0, k); p.dy = -Math.sin(k * Math.PI) * 12; p.rot = lerp(0.08, 0, k); p.lean = lerp(4, 0, k); p.sy = 1 - 0.05 * Math.sin(k * Math.PI); }
            } else if (action === 'heavy') {
                if (t < 0.16) { const k = easeOut(t / 0.16); p.sy = 1 - 0.22 * k; p.sx = 1 + 0.16 * k; p.dy = 9 * k; p.rot = -0.1 * k; p.lean = -5 * k; p.bend = 3 * k; p.charge = k; }
                else if (t < 0.36) { const k = (t - 0.16) / 0.2; p.dy = -Math.sin(k * Math.PI * 0.5) * 70; p.dx = k * 220; p.rot = -0.42 + k * 0.2; p.sx = 1.08; p.sy = 0.96; p.lean = 10; p.charge = 1; p.ghosts = k > 0.35 ? 0.7 : 0; }
                else if (t < hitAt) { const k = (t - 0.36) / Math.max(0.01, hitAt - 0.36); p.dy = lerp(-70, 10, easeIn(k)); p.dx = lerp(220, 336, k); p.rot = lerp(-0.22, 0.55, k); p.sx = 1.16; p.sy = 0.84; p.lean = 16; p.charge = 1; p.ghosts = 1; }
                else if (t < hitAt + 0.24) { const k = phase(t, hitAt, 0.24); const s = Math.sin(k * Math.PI); p.dy = 10 * (1 - easeOut(k)); p.dx = 336 + 14 * easeOut(k); p.rot = lerp(0.55, 0.3, easeOut(k)); p.sx = 1 + 0.08 * s; p.sy = 1 - 0.1 * s; p.lean = 8; p.charge = 1; }
                else { const k = easeInOut(phase(t, hitAt + 0.24, Math.max(0.01, pDur - hitAt - 0.24))); p.dx = lerp(350, 0, k); p.dy = 10 * (1 - k) - Math.sin(k * Math.PI) * 28; p.rot = lerp(0.3, 0, k); p.sy = 1 + 0.04 * Math.sin(k * Math.PI); }
            } else {
                if (t < 0.12) { const k = easeOut(t / 0.12); p.dx = -18 * k; p.sy = 1 - 0.16 * k; p.sx = 1 + 0.12 * k; p.rot = -0.12 * k; p.lean = -6 * k; p.charge = k; }
                else if (t < hitAt) { const k = easeIn((t - 0.12) / Math.max(0.01, hitAt - 0.12)); p.dx = lerp(-18, 336, k); p.rot = lerp(-0.12, 0.34, k); p.sx = 1.16; p.sy = 0.88; p.lean = 22; p.bend = -6; p.step = k * 14; p.charge = 1; p.ghosts = 1; }
                else if (t < hitAt + 0.24) { const k = phase(t, hitAt, 0.24); const s = Math.sin(k * Math.PI); p.dx = 336 + 18 * easeOut(k); p.rot = 0.34 - 0.1 * k; p.sx = 1 + 0.05 * s; p.sy = 1 - 0.05 * s; p.charge = 1; p.lean = 8; }
                else if (t < hitAt + 0.44) { const k = phase(t, hitAt + 0.24, 0.2); p.dx = 354; p.rot = 0.24 + Math.sin((t - hitAt) * 20) * 0.02; p.lean = 5; p.bend = 2; p.sy = 1 + 0.015 * Math.sin((t - hitAt) * 16); }
                else { const k = easeInOut(phase(t, hitAt + 0.44, Math.max(0.01, pDur - hitAt - 0.44))); p.dx = lerp(354, 0, k); p.rot = lerp(0.24, 0, k); p.dy = -Math.sin(k * Math.PI) * 20; p.lean = lerp(4, 0, k); }
            }
        } else if (cls === 'mage') {
            const castAt = fx.castAt || (action === 'skill' ? 0.66 : (action === 'heavy' ? 0.40 : 0.42));
            if (action === 'skill') {
                if (t < castAt) {
                    const k = easeOut(t / castAt); const tremor = k > 0.55 ? Math.sin(animTime * 42) * 1.3 : 0;
                    p.dy = -12 * k; p.rot = -0.1 * k; p.sx = 1 + 0.08 * k; p.sy = 1 - 0.05 * k; p.charge = k;
                    p.waveAmp = 3 * k; p.wave = animTime * 9; p.lean = -3 * k + tremor;
                } else if (t < hitAt) {
                    p.dy = -12 + Math.sin(animTime * 22) * 1.5; p.sx = 1.05; p.sy = 0.96; p.charge = 1; p.lean = 3; p.waveAmp = 2.5; p.wave = animTime * 10;
                } else if (t < hitAt + 0.3) {
                    const k = phase(t, hitAt, 0.3);
                    p.dx = -12 * easeOut(k) + Math.sin(animTime * 40) * 1.4; p.dy = -10; p.rot = -0.06; p.sx = 1.04; p.sy = 0.96; p.charge = 1; p.waveAmp = 2.2; p.wave = animTime * 11;
                } else {
                    const k = phase(t, hitAt + 0.3, Math.max(0.01, pDur - hitAt - 0.3));
                    p.dy = lerp(-10, 0, easeOut(k)); p.dx = -12 * (1 - k) - 5 * Math.sin(k * Math.PI); p.charge = 1 - k; p.waveAmp = 1.6 * (1 - k); p.wave = animTime * 9;
                }
            } else if (action === 'heavy') {
                if (t < castAt) { const k = easeOut(t / castAt); p.dy = -11 * k; p.rot = -0.09 * k; p.sx = 1 + 0.07 * k; p.sy = 1 - 0.05 * k; p.charge = k; p.waveAmp = 2.5 * k; p.wave = animTime * 9; p.lean = -2 * k; }
                else if (t < hitAt) { const k = (t - castAt) / Math.max(0.01, hitAt - castAt); p.dy = -11 - 3 * Math.sin(k * Math.PI); p.dx = -8 * Math.sin(k * Math.PI); p.rot = 0.1 * Math.sin(k * Math.PI * 2); p.sx = 1.04; p.sy = 0.96; p.charge = 1; p.waveAmp = 2.2; p.wave = animTime * 10; }
                else if (t < hitAt + 0.26) { const k = easeOut(phase(t, hitAt, 0.26)); p.dx = -8 * Math.sin(k * Math.PI); p.dy = -11 * (1 - k); p.charge = 1 - k * 0.5; p.waveAmp = 1.8 * (1 - k * 0.5); p.wave = animTime * 9; }
                else { const k = phase(t, hitAt + 0.26, Math.max(0.01, pDur - hitAt - 0.26)); p.dx = -4 * Math.sin(k * Math.PI) * (1 - k); p.dy = 0; p.charge = 0.5 * (1 - k); }
            } else {
                if (t < castAt) { const k = easeOut(t / castAt); p.dy = -8 * k; p.rot = -0.07 * k; p.sx = 1 + 0.05 * k; p.sy = 1 - 0.04 * k; p.charge = k; p.waveAmp = 2 * k; p.wave = animTime * 9; p.lean = -2 * k; }
                else if (t < hitAt) { const k = (t - castAt) / Math.max(0.01, hitAt - castAt); p.dx = lerp(0, -14, easeOut(k)); p.dy = -8 + 2 * k; p.rot = -0.14; p.sx = 0.96; p.sy = 1.04; p.charge = 1; p.waveAmp = 1.8; p.wave = animTime * 10; }
                else { const k = phase(t, hitAt, Math.max(0.01, pDur - hitAt)); p.dx = lerp(-14, 0, easeOut(k)) - 6 * Math.sin(k * Math.PI); p.dy = lerp(-6, 0, k); p.rot = lerp(-0.14, 0, k); p.charge = 1 - k; p.waveAmp = 1.4 * (1 - k); p.wave = animTime * 9; }
            }
        } else {
            if (action === 'attack') {
                if (t < 0.05) { const k = t / 0.05; p.sx = 1.1; p.sy = 0.88; p.rot = -0.12; p.dx = -6 * k; p.lean = -4; p.charge = k; }
                else if (t < hitAt) { const k = easeIn((t - 0.05) / Math.max(0.01, hitAt - 0.05)); p.dx = lerp(-6, 334, k); p.rot = lerp(-0.12, 0.3, k); p.sx = 1.16; p.sy = 0.86; p.lean = 22; p.bend = -6; p.step = k * 15; p.charge = 1; p.ghosts = 1; }
                else if (t < 0.34) { const k = phase(t, hitAt, 0.17); p.dx = 334 + 18 * easeOut(k); p.rot = lerp(0.3, 0.1, k); p.charge = 1; p.lean = 6; }
                else { const k = easeInOut(phase(t, 0.34, Math.max(0.01, pDur - 0.34))); p.dx = lerp(352, 0, k); p.dy = -Math.sin(k * Math.PI) * 22; p.rot = lerp(0.1, 0, k); p.sy = 1 - 0.05 * Math.sin(k * Math.PI); p.step = -6 * Math.sin(k * Math.PI); p.ghosts = k < 0.5 ? 1 : 0; }
            } else if (action === 'heavy') {
                if (t < 0.08) { const k = t / 0.08; p.alpha = 1 - k; p.sy = 1 - 0.22 * k; p.sx = 1 + 0.14 * k; p.charge = k; }
                else if (t < 0.12) { p.vis = false; }
                else if (t < hitAt) { const k = easeOut((t - 0.12) / Math.max(0.01, hitAt - 0.12)); p.dx = lerp(560, 390, k); p.rot = -0.24; p.sx = 1.08; p.sy = 0.92; p.lean = -10; p.charge = 1; p.ghosts = 1; p.alpha = k < 0.5 ? clamp01(k * 2.5) : 1; }
                else if (t < 0.44) { const k = phase(t, hitAt, 0.18); p.dx = 390 + 16 * easeOut(k); p.rot = lerp(-0.24, 0.2, k); p.charge = 1; p.lean = -4; }
                else if (t < 0.56) { const k = phase(t, 0.44, 0.12); p.dx = 406; p.alpha = 1 - k; p.dy = -10 * Math.sin(k * Math.PI); p.charge = 1; }
                else if (t < 0.62) { p.vis = false; }
                else { const k = phase(t, 0.62, Math.max(0.01, pDur - 0.62)); p.dx = 0; p.dy = 10 * (1 - easeOut(k)); p.alpha = clamp01(k * 1.6); p.sy = 1 - 0.1 * Math.sin(k * Math.PI); p.charge = 0; }
            } else {
                if (t < 0.10) { const k = t / 0.10; p.alpha = 1 - k; p.sy = 1 - 0.24 * k; p.sx = 1 + 0.15 * k; p.charge = k; }
                else if (t < 0.14) { p.vis = false; }
                else if (t < hitAt) { const k = easeOut((t - 0.14) / Math.max(0.01, hitAt - 0.14)); p.dx = lerp(580, 408, k); p.rot = -0.22; p.sx = 1.1; p.sy = 0.9; p.lean = -10; p.charge = 1; p.ghosts = 1; p.alpha = k < 0.5 ? clamp01(k * 2.5) : 1; }
                else if (t < 0.54) { const k = phase(t, hitAt, 0.18); p.dx = 408 + 14 * easeOut(k); p.rot = lerp(-0.22, 0.16, k); p.charge = 1; p.lean = -3; }
                else if (t < 0.64) { const k = phase(t, 0.54, 0.10); p.dx = 422; p.alpha = 1 - k; p.dy = -12 * Math.sin(k * Math.PI); p.charge = 1; }
                else if (t < 0.70) { p.vis = false; }
                else if (t < 0.84) { const k = phase(t, 0.70, 0.14); p.dx = 0; p.dy = 10 * (1 - easeOut(k)); p.alpha = clamp01(k * 1.7); p.sy = 1 - 0.12 * Math.sin(k * Math.PI); p.sx = 1 + 0.06 * Math.sin(k * Math.PI); p.charge = 0; }
                else { const k = phase(t, 0.84, Math.max(0.01, pDur - 0.84)); p.sy = 1 - 0.04 * Math.sin(k * Math.PI); }
            }
        }
        if (fx.flags.playerDodged && fx.hitPlayerAt >= 0) {
            const k = phase(t, fx.hitPlayerAt - 0.10, 0.4);
            if (k > 0 && k < 1) { const s = Math.sin(k * Math.PI); p.dx -= 70 * s; p.dy -= 40 * s; p.rot -= 0.42 * s; p.lean -= 10 * s; }
        }
        // Encaja el golpe: retrocede y se dobla (menos si se cubría); la sacudida y el destello van aparte
        const hurt = fx.hitPlayerAt >= 0 && !fx.flags.playerDodged && t >= fx.hitPlayerAt
            ? (1 - easeOut(phase(t, fx.hitPlayerAt, 0.42))) * (fx.flags.defending ? 0.45 : 1) : 0;
        p.dx -= 10 * hurt; p.lean -= 8 * hurt; p.rot -= 0.07 * hurt;
        p.breathe = !p.charge && idlePose(0.6).breathe;
        p.seed = 0.6;
        heroLimbs(p, fx, t, hurt);
        return p;
    }

    // ── Personalidad de movimiento por enemigo (1.8.0) ────────────────────────
    function enemyKind() {
        const n = String((state && state.enemyName) || '').toLowerCase();
        if (/\brat/.test(n)) return 'rat';   // «Rata gigante» y «Giant Rat»
        // Los enemigos de mazmorra se mueven como la criatura cuyo sprite usan (EnemySprites.ForName).
        if (/goblin|trasgo|escudado|shieldbearer/.test(n)) return 'goblin';
        if (/skelet|esquelet|araña|spider/.test(n)) return 'skeleton';
        if (/\borc|berserker/.test(n)) return 'orc';
        if (n.indexOf('drag') >= 0 || n.indexOf('dragón') >= 0 || n.indexOf('dragon') >= 0) return 'dragon';
        return 'goblin';   // el sprite por defecto de EnemySprites.ForName
    }

    // Sello de cada criatura en el cuerpo: saltitos de rata, rebote de goblin, traqueteo de esqueleto, vaivén
    // de orco o vuelo del dragón (sube con cada aletazo). Se atenúa mientras ataca. Cola, alas, mandíbula y
    // brazos los mueve el idle de su rig: el sprite ya no se estira entero como una sola pieza.
    function applyEnemyKind(pose, kind) {
        const tm = animTime, act = 1 - clamp01(pose.charge || 0) * 0.75;
        if (kind === 'rat') {
            pose.dy -= Math.abs(Math.sin(tm * 6.4 + 0.5)) * 3.2 * act;
            pose.bend += Math.sin(tm * 8.1) * 2.2 * act;
        } else if (kind === 'goblin') {
            pose.dy -= Math.abs(Math.sin(tm * 3.3 + 0.3)) * 3.4 * act;
            pose.bend += Math.sin(tm * 2.6 + 0.8) * 2.6 * act;
        } else if (kind === 'skeleton') {
            pose.bend += Math.sin(tm * 6.8) * 2.6 * act;
            pose.step += Math.sin(tm * 4.2 + 0.9) * 2.2 * act;
        } else if (kind === 'orc') {
            pose.bend += Math.sin(tm * 1.3 + 0.6) * 3.0 * act;
        } else if (kind === 'dragon') {
            pose.dy += Math.sin(tm * 4.2 + 1.2) * 3.6;
            pose.waveAmp = 2.4; pose.wave = tm * 6.2;
        }
        return pose;
    }

    // Piezas del enemigo durante la ronda, sumadas a su reposo: carga (up), golpe con rebote (hold), encajar (hurt),
    // aturdimiento (daze) y muerte (limp). Mira a la izquierda: giro negativo = el arma barre hacia el héroe.
    function enemyLimbs(e, kind, fx, t) {
        const parts = e.parts = RIGS[kind].idle(animTime + e.seed), F = fx.flags, breath = fx.eType === 'breath';
        const hit = fx.hitAt >= 0 && t >= fx.hitAt && !F.enemyDodged;
        const hurt = hit ? (1 - easeOut(phase(t, fx.hitAt, 0.4))) * (fx.crit ? 1.35 : 1) : 0;
        const daze = hit && F.enemyStunned && !F.enemyDead ? Math.sin(animTime * 6) : 0;
        const limp = F.enemyDead ? easeInOut(phase(t, Math.max(0, fx.hitAt) + 0.12, 0.4)) : 0;
        let w = 0, s = 0, r = 0;
        if (F.enemyActs && t >= fx.enemyStart) {
            const et = t - fx.enemyStart;
            w = easeOut(phase(et, 0, breath ? 0.26 : 0.16));
            s = easeOutBack(phase(et, breath ? 0.28 : fx.eHit - 0.07, 0.1));
            r = easeInOut(phase(et, breath ? 0.88 : fx.eHit + 0.18, 0.25));
        }
        const up = w * (1 - Math.min(1, s)), hold = s * (1 - r);
        if (kind === 'rat') {            // se encabrita y muerde
            limb(parts, 'head', 0.2 * up - 0.2 * hold + 0.2 * hurt + 0.12 * daze - 0.25 * limp, 2 * hurt - 3 * hold, 2 * hold - up);
            limb(parts, 'tail', 0.8 * hurt + 0.9 * limp - 0.6 * (up + hold));
        } else if (kind === 'goblin') {  // alza la daga y la clava de arriba abajo
            limb(parts, 'weapon', 0.6 * up - 1.9 * hold + 0.8 * hurt + 1.2 * limp, -3 * hold, 6 * limp - 2 * up);
            limb(parts, 'armL', 1.1 * up - 0.5 * hold + hurt - 0.6 * limp);
            limb(parts, 'head', 0.12 * up + 0.3 * hurt + 0.2 * daze - 0.3 * limp, 2 * hurt - 2 * hold, hold + 2 * limp);
        } else if (kind === 'dragon') {  // alas arriba al cargar, barrido al golpear o soplar, caídas al morir
            const spread = 0.5 * up - 0.7 * hold + 0.5 * hurt - 0.9 * limp;
            limb(parts, 'wingL', spread); limb(parts, 'wingR', -spread);
            limb(parts, 'head', 0.18 * up - 0.15 * hold + 0.25 * hurt + 0.2 * daze, up - 3 * hold + 2 * hurt, 2 * hold - 2 * up + 3 * limp);
            limb(parts, 'tail', 0.5 * (up + hold) - 0.6 * hurt + 0.8 * limp);
        } else {                         // esqueleto y orco: tajo por encima de la cabeza; el brazo da la vuelta entera
            wield(parts, 'armR', 'weapon', (r >= 1 ? 0 : -2.6 * w - 1.7 * s - 1.98 * r) - 0.6 * hurt - 1.4 * limp, 0.5 * up - 1.5 * hold + 1.5 * limp);
            limb(parts, 'armL', up - 0.4 * hold + 0.9 * hurt + 1.6 * limp, -4 * limp, 6 * limp);
            limb(parts, 'head', 0.25 * hurt + 0.25 * daze + 0.9 * limp, 2 * hurt - 2 * hold - 6 * limp, hold + 8 * limp - 5 * Math.sin(limp * Math.PI));
            limb(parts, 'jaw', 0, 0, 2 * Math.max(hurt, up, limp));
            // Al morir se desarma: cada hueso cae por su lado
            limb(parts, 'weapon', 0, 4 * limp, 5 * limp); limb(parts, 'legL', 0.9 * limp); limb(parts, 'legR', -0.9 * limp);
        }
        if (F.enemyEnraged && !F.enemyDead) limb(parts, parts.armL ? 'armL' : 'head', Math.sin(animTime * 23) * 0.07);   // tiembla de furia
    }

    function enemyPoseAt(fx, t) {
        const e = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, vis: true, charge: 0, lean: 0, bend: 0, step: 0, wave: 0, waveAmp: 0 };
        if (!fx) return e;
        const flags = fx.flags;
        if (fx.hitAt >= 0 && t >= fx.hitAt && !flags.enemyDodged) {
            const kb = 1 - easeOut(phase(t, fx.hitAt, 0.36));
            const power = fx.crit ? 1.35 : 1;
            e.dx += 30 * kb * power;
            e.rot += 0.16 * kb * power;
            e.lean += -14 * kb * power;
            e.bend += 6 * kb * power;
            if (kb > 0.55) { const s = (kb - 0.55) / 0.45; e.sx = 1 + 0.12 * s; e.sy = 1 - 0.14 * s; }
        }
        if (flags.enemyDodged && fx.hitAt >= 0) {
            const k = phase(t, fx.hitAt - 0.06, 0.4);
            if (k > 0 && k < 1) { const s = Math.sin(k * Math.PI); e.dx += 60 * s; e.dy -= 30 * s; e.rot += 0.22 * s; e.lean += 8 * s; }
        }
        if (flags.enemyActs && t >= fx.enemyStart) {
            const et = t - fx.enemyStart;
            if (fx.eType === 'lunge') {
                if (et < 0.14) { const k = easeOut(et / 0.14); e.dx += 18 * k; e.rot += 0.12 * k; e.sy = 1 - 0.1 * k; e.sx = 1 + 0.08 * k; e.lean += -6 * k; e.charge = k; }
                else if (et < fx.eHit) { const k = easeOut((et - 0.14) / Math.max(0.01, fx.eHit - 0.14)); e.dx += lerp(18, -320, k); e.rot = lerp(0.12, -0.26, k); e.sx = 1.12; e.sy = 0.88; e.lean = -12; e.step = k * 8; e.charge = 1; }
                else if (et < fx.eHit + 0.18) { const k = phase(et, fx.eHit, 0.18); e.dx = -320 + 14 * easeOut(k); e.rot = lerp(-0.26, 0.16, k); e.lean = -4 * (1 - k); e.charge = 1; }
                else { const k = easeInOut(phase(et, fx.eHit + 0.18, Math.max(0.01, fx.eDur - fx.eHit - 0.18))); e.dx = lerp(-306, 0, k); e.dy = -Math.sin(k * Math.PI) * 14; e.rot = lerp(0.16, 0, k); }
            } else if (fx.eType === 'heavy') {
                if (et < 0.22) { const k = easeOut(et / 0.22); e.dx += 24 * k; e.rot += 0.18 * k; e.sy = 1 + 0.06 * k; e.sx = 1 - 0.04 * k; e.lean += 8 * k; e.charge = k; }
                else if (et < fx.eHit) { const k = easeOut((et - 0.22) / Math.max(0.01, fx.eHit - 0.22)); e.dx += lerp(24, -336, k); e.rot = lerp(0.18, -0.34, k); e.sx = 1.14; e.sy = 0.86; e.lean = -14; e.dy = -Math.sin(k * Math.PI) * 40; e.charge = 1; }
                else if (et < fx.eHit + 0.2) { const k = phase(et, fx.eHit, 0.2); const s = Math.sin(k * Math.PI); e.dx = -336 + 16 * easeOut(k); e.rot = lerp(-0.34, 0.18, k); e.sx = 1 + 0.08 * s; e.sy = 1 - 0.08 * s; e.charge = 1; }
                else { const k = easeInOut(phase(et, fx.eHit + 0.2, Math.max(0.01, fx.eDur - fx.eHit - 0.2))); e.dx = lerp(-320, 0, k); e.rot = lerp(0.18, 0, k); e.dy = -Math.sin(k * Math.PI) * 18; }
            } else if (fx.eType === 'venom') {
                if (et < 0.18) { const k = easeOut(et / 0.18); e.dx += 14 * k; e.rot += 0.10 * k; e.sy = 1 + 0.05 * k; e.sx = 1 - 0.03 * k; e.lean += 6 * k; e.charge = k; }
                else if (et < fx.eHit) { const k = (et - 0.18) / Math.max(0.01, fx.eHit - 0.18); e.dx = 14 * (1 - k) - 8 * Math.sin(k * Math.PI); e.rot = lerp(0.18, -0.12, k); e.charge = 1; }
                else { const k = easeOut(phase(et, fx.eHit, Math.max(0.01, fx.eDur - fx.eHit))); e.dx = -6 * (1 - k); e.rot = -0.1 * (1 - k); }
            } else if (fx.eType === 'breath') {
                if (et < 0.30) { const k = easeOut(et / 0.30); e.dx += 20 * k; e.rot -= 0.12 * k; e.sy = 1 + 0.09 * k; e.sx = 1 + 0.05 * k; e.lean = 6 * k; e.charge = k; }
                else if (et < 0.88) { const k = phase(et, 0.30, 0.30); e.dx = 20 - 10 * easeOut(k) + Math.sin(animTime * 36) * 1.5; e.rot = 0.14; e.sx = 1.06; e.sy = 1.04; e.lean = -10; e.charge = 1; }
                else { const k = easeOut(phase(et, 0.88, Math.max(0.01, fx.eDur - 0.88))); e.dx = 10 * (1 - k); e.rot = 0.14 * (1 - k); e.charge = 1 - k; }
            }
        }
        if (flags.enemyDead) {
            const k = phase(t, Math.max(0, fx.hitAt) + 0.12, 0.64);
            e.alpha = 1 - k;
            e.rot += 0.9 * easeIn(k);
            e.dy += 26 * easeIn(k);
            e.sx *= 1 + 0.1 * k;
            e.sy *= 1 - 0.18 * easeIn(k);
            if (k >= 1) e.vis = false;
        } else if (flags.enemyStunned) {
            if (fx.hitAt >= 0 && t >= fx.hitAt && t < fx.hitAt + 0.34) { const k = phase(t, fx.hitAt, 0.34); e.sx *= 1 - 0.06 * Math.sin(k * Math.PI); e.sy *= 1 - 0.06 * Math.sin(k * Math.PI); }
            if (fx.hitAt >= 0 && t > fx.hitAt + 0.15) { e.rot += Math.sin(animTime * 7) * 0.07; e.lean += Math.sin(animTime * 5.2) * 4; e.dy += Math.sin(animTime * 6) * 2; }
        }
        if (flags.enemyEnraged && !flags.enemyDead) { e.sy *= 1 + Math.sin(animTime * 7) * 0.03; e.bend += Math.sin(animTime * 4.4) * 2.5; }
        return e;
    }
    // ── Capas de efectos ──────────────────────────────────────────────────────
    function fadeK(k) { return clamp01(1 - Math.pow(clamp01(k), 2.2)); }

    function drawGroundFx(fx, t, pal) {
        const px = COMBAT_LAYOUT.px, ex = COMBAT_LAYOUT.ex;
        const hitAt = fx.hitAt;
        if (fx.cls === 'mage' && fx.action !== 'defend') {
            const castAt = fx.castAt || (fx.action === 'skill' ? 0.66 : (fx.action === 'heavy' ? 0.40 : 0.42));
            const grow = phase(t, 0, fx.action === 'skill' ? 0.34 : 0.28);
            const fade = 1 - phase(t, castAt, 0.3);
            if (grow > 0 && fade > 0) drawMagicCircle(px, 214, 66, grow, pal, fade, animTime * 1.4);
            if (fx.action !== 'attack') {
                const extraFade = 1 - phase(t, castAt + 0.06, 0.34);
                if (extraFade > 0 && t > 0.08) drawMagicCircle(px, 214, 94, phase(t, 0.08, 0.3), pal, 0.55 * extraFade, -animTime * 0.9);
            }
            if (fx.action === 'skill') {
                const k = phase(t, 0.22, 0.34);
                const fadeE = 1 - phase(t, hitAt + 0.06, 0.26);
                if (k > 0 && fadeE > 0) drawMagicCircle(ex, 214, 64, k, pal, fadeE, -animTime * 1.7);
            }
        }
        if (fx.cls === 'warrior' && fx.action === 'heavy' && hitAt >= 0 && t >= hitAt) {
            const slamX = px + 344;
            const fade = 1 - phase(t, hitAt + 0.62, 0.5);
            if (fade > 0) drawCrack(slamX, 214, phase(t, hitAt, 0.32), pal.light, fade);
            drawShockRing(slamX, 214, 130, 26, phase(t, hitAt, 0.56), pal.light, 1);
            drawShockRing(slamX, 214, 84, 17, phase(t, hitAt + 0.05, 0.5), [255, 224, 160], 0.85);
            drawShockRing(ex + 24, 214, 62, 13, phase(t, hitAt, 0.44), [255, 200, 120], 0.7);
        }
        if (fx.cls === 'warrior' && fx.action === 'skill' && hitAt >= 0 && t >= hitAt) {
            drawShockRing(ex - 20, 214, 102, 22, phase(t, hitAt, 0.48), pal.light, 0.95);
            drawShockRing(ex - 20, 214, 66, 14, phase(t, hitAt + 0.04, 0.42), [255, 240, 200], 0.8);
            const cf = 1 - phase(t, hitAt + 0.5, 0.46);
            if (cf > 0) drawCrack(ex - 10, 214, phase(t, hitAt, 0.3), pal.light, cf);
        }
        if (fx.cls === 'mage' && fx.action === 'skill' && hitAt >= 0 && t >= hitAt) {
            drawShockRing(ex, 212, 138, 30, phase(t, hitAt, 0.54), pal.light, 1);
            drawShockRing(ex, 212, 94, 20, phase(t, hitAt + 0.04, 0.48), [255, 255, 255], 0.85);
            drawShockRing(ex, 212, 56, 12, phase(t, hitAt + 0.08, 0.42), pal.main, 0.7);
        }
        if (fx.cls === 'mage' && fx.action === 'heavy' && hitAt >= 0 && t >= hitAt) {
            drawShockRing(ex, 212, 110, 24, phase(t, hitAt, 0.48), pal.light, 0.9);
        }
        if (fx.cls === 'rogue' && hitAt >= 0 && t >= hitAt) {
            const big = fx.action === 'heavy' || fx.action === 'skill';
            drawShockRing(ex - 4, 212, big ? 76 : 58, big ? 16 : 12, phase(t, hitAt, 0.4), pal.light, 0.8);
        }
        if (fx.hitPlayerAt >= 0 && !fx.flags.playerDodged && t >= fx.hitPlayerAt) {
            const heavy = fx.eType === 'heavy' || fx.eType === 'breath';
            const col = fx.eType === 'venom' ? [150, 230, 110] : (fx.eType === 'breath' ? [255, 170, 80] : [255, 160, 130]);
            drawShockRing(px + 8, 214, heavy ? 86 : 62, heavy ? 18 : 13, phase(t, fx.hitPlayerAt, 0.42), col, 0.72);
            if (heavy) {
                const cf = 1 - phase(t, fx.hitPlayerAt + 0.4, 0.4);
                if (cf > 0) drawCrack(px + 8, 214, phase(t, fx.hitPlayerAt, 0.3), col, cf * 0.8);
            }
        }
    }

    function drawCombatBackFx(fx, t, pal) {
        if (!fx) return;
        const hitAt = fx.hitAt;
        if (fx.cls === 'warrior' && fx.action === 'attack') {
            const a = phase(t, 0.12, 0.08) * (1 - phase(t, hitAt + 0.04, 0.3));
            if (a > 0) drawSpeedLines(64, 232, 0.5 * a, pal.light, false, 3.1);
        } else if (fx.cls === 'warrior' && fx.action === 'heavy') {
            const a = phase(t, 0.14, 0.12) * (1 - phase(t, hitAt + 0.05, 0.4));
            if (a > 0) drawSpeedLines(50, 236, 0.42 * a, pal.light, false, 7.7);
        } else if (fx.cls === 'warrior' && fx.action === 'skill') {
            const a = phase(t, 0.1, 0.08) * (1 - phase(t, hitAt + 0.08, 0.3));
            if (a > 0) drawSpeedLines(64, 232, 0.58 * a, pal.light, false, 5.5);
        } else if (fx.cls === 'rogue' && fx.action === 'attack') {
            const a = phase(t, 0.04, 0.06) * (1 - phase(t, hitAt + 0.04, 0.26));
            if (a > 0) drawSpeedLines(70, 226, 0.45 * a, pal.light, false, 9.3);
        } else if (fx.cls === 'mage' && fx.action === 'skill' && hitAt >= 0 && t >= hitAt - 0.04) {
            const a = 1 - phase(t, hitAt + 0.02, 0.3);
            if (a > 0) drawSpeedLines(60, 230, 0.32 * a, pal.light, true, 11.7);
        }
    }

    function drawPlayerFx(fx, t, pal) {
        const px = COMBAT_LAYOUT.px, ex = COMBAT_LAYOUT.ex;
        const hitAt = fx.hitAt;
        const cls = fx.cls, action = fx.action;
        const eCx = ex - 4, eCy = 128;
        if (action === 'defend') return;

        if (cls === 'warrior') {
            if (action === 'attack') {
                const dk = phase(t, 0.13, 0.13);
                const fadeD = 1 - phase(t, hitAt + 0.05, 0.28);
                if (dk > 0 && fadeD > 0) drawDashStreaks(px + 20, px + 24 + 320 * easeOut(dk), 188, pal, 0.8 * fadeD);
                const k1 = phase(t, hitAt - 0.055, 0.3);
                if (k1 > 0 && k1 < 1) drawSlashArc(eCx + 6, eCy + 4, 80, -2.55, 0.55, 17 + (fx.crit ? 4 : 0), k1, [255, 226, 170], fadeK(k1), pal);
                const k2 = phase(t, hitAt + 0.015, 0.26);
                if (k2 > 0 && k2 < 1) drawSlashArc(eCx - 4, eCy + 8, 64, -2.2, 0.95, 12, k2, pal.light, fadeK(k2), pal);
                const ik = phase(t, hitAt - 0.04, 0.46);
                if (ik > 0 && ik < 1) drawImpactBurst(eCx + 4, eCy, ik, pal, fx.crit);
            } else if (action === 'heavy') {
                const jk = phase(t, 0.16, 0.32);
                if (jk > 0 && jk < 1) { drawDustBurst(px + 8, 214, jk, -1, 0.9); drawDustBurst(px + 16, 214, jk, 1, 0.75); }
                if (t >= 0.16 && t < hitAt) {
                    const dk = phase(t, 0.16, hitAt - 0.16);
                    const sx = px + 24 + 220 * Math.max(0, (dk - 0.5) * 2) + 110 * Math.min(1, dk * 2);
                    const sy = 196 - Math.sin(Math.min(1, dk) * Math.PI * 0.5) * 58;
                    drawStreak(sx, sy - 8, sx - 26, sy - 74, 9, pal.light, 0.55);
                    drawStreak(sx + 8, sy, sx - 12, sy - 52, 5, [255, 255, 255], 0.45);
                }
                const sk = phase(t, hitAt - 0.085, 0.32);
                if (sk > 0 && sk < 1) drawSlashArc(eCx + 4, eCy + 16, 90, -3.0, 0.35, 21 + (fx.crit ? 4 : 0), sk, [255, 228, 172], fadeK(sk), pal);
                if (sk > 0.15 && sk < 0.95) drawSlashArc(eCx - 8, eCy + 14, 78, 2.9, 0.15, 15, phase(t, hitAt - 0.02, 0.3), pal.light, 0.9, pal);
                const ik = phase(t, hitAt - 0.03, 0.52);
                if (ik > 0 && ik < 1) drawImpactBurst(eCx + 6, eCy + 16, ik, pal, true);
                const dk2 = phase(t, hitAt - 0.01, 0.55);
                if (dk2 > 0 && dk2 < 1) { drawDustBurst(px + 338, 214, dk2, -1, 1); drawDustBurst(px + 352, 214, dk2, 1, 1); }
            } else {
                const dk = phase(t, 0.11, 0.19);
                const fadeD = 1 - phase(t, hitAt + 0.05, 0.3);
                if (dk > 0 && fadeD > 0) {
                    const headX = px - 14 + 352 * easeIn(dk);
                    drawDashStreaks(px + 4, headX, 188, pal, 1 * fadeD);
                    const rx = headX + 46, ry = 132;
                    drawRadialGlow(rx, ry, 52, pal.glow[0], pal.glow[1], pal.glow[2], 0.65 * fadeD);
                    drawStreak(rx - 30, ry, rx + 22, ry, 7, pal.light, 0.9 * fadeD);
                    drawStreak(rx - 18, ry - 20, rx + 18, ry - 12, 5, [255, 255, 255], 0.75 * fadeD);
                    drawStreak(rx - 18, ry + 20, rx + 18, ry + 12, 5, [255, 255, 255], 0.75 * fadeD);
                    offCtx.save();
                    offCtx.fillStyle = rgb(pal.light[0], pal.light[1], pal.light[2], 0.92 * fadeD);
                    offCtx.beginPath(); offCtx.moveTo(rx + 40, ry); offCtx.lineTo(rx + 4, ry - 30); offCtx.lineTo(rx + 4, ry + 30); offCtx.closePath(); offCtx.fill();
                    offCtx.fillStyle = rgb(255, 255, 255, 0.9 * fadeD);
                    offCtx.beginPath(); offCtx.moveTo(rx + 30, ry); offCtx.lineTo(rx + 10, ry - 16); offCtx.lineTo(rx + 10, ry + 16); offCtx.closePath(); offCtx.fill();
                    offCtx.restore();
                }
                const ik = phase(t, hitAt - 0.045, 0.48);
                if (ik > 0 && ik < 1) drawImpactBurst(eCx + 8, eCy, ik, pal, fx.crit);
                const sw = phase(t, hitAt - 0.05, 0.32);
                if (sw > 0 && sw < 1) drawSlashArc(eCx + 8, eCy, 82, -2.35, 0.8, 16, sw, pal.light, fadeK(sw), pal);
                const wk = phase(t, hitAt, 0.3);
                if (wk > 0 && wk < 1) drawShockRing(eCx + 4, eCy, 46, 52, wk, [255, 236, 170], 0.8);
            }
        } else if (cls === 'mage') {
            const castAt = fx.castAt || (action === 'skill' ? 0.66 : (action === 'heavy' ? 0.40 : 0.42));
            const orb = mageOrb(fx, t), hx = orb.x, hy = orb.y;
            const chargeK = phase(t, 0, castAt);
            if (chargeK > 0 && chargeK < 1) {
                const rMax = action === 'heavy' ? 15 : (action === 'attack' ? 11 : 9);
                const r = rMax * (0.32 + 0.68 * easeOut(chargeK)) * (1 + 0.08 * Math.sin(animTime * 21));
                drawOrb(hx, hy, r, pal, 1, animTime);
                const motes = action === 'heavy' ? 3 : (action === 'skill' ? 4 : 1);
                for (let i = 0; i < motes; i++) {
                    const a = animTime * (5.5 + i * 0.8) + i * 2.094;
                    const rad = 20 + chargeK * (action === 'skill' ? 30 : 16);
                    drawOrb(hx + Math.cos(a) * rad, hy + Math.sin(a) * rad * 0.72, 4 + i * 0.5, pal, 0.9, animTime + i);
                }
                if (action !== 'attack' && chargeK > 0.25) {
                    for (let i = 0; i < 3; i++) {
                        const a = animTime * 9 + i * 2.1;
                        drawLightning(hx, hy, hx + Math.cos(a) * (24 + 18 * chargeK), hy + Math.sin(a) * (18 + 14 * chargeK), 1.3, pal.light, 0.55 * chargeK, Math.floor(animTime * 24) + i * 13, 7);
                    }
                }
                // Motas ascendentes alrededor del mago
                for (let i = 0; i < 4; i++) {
                    const u = (animTime * 1.3 + i * 0.27) % 1;
                    fillRect(Math.round(px - 26 + i * 22 + Math.sin(u * 6 + i) * 8), Math.round(196 - u * 84), 3, 3, pal.light[0], pal.light[1], pal.light[2], 0.75 * chargeK * (1 - u));
                }
            }
            if (action === 'skill') {
                // Motas que convergen al orbe antes del haz
                for (let i = 0; i < 4; i++) {
                    const conv = phase(t, 0.30 + i * 0.05, 0.30);
                    if (conv > 0 && conv < 1) {
                        const a = i * 1.57 + animTime * 3;
                        const rad = lerp(70, 6, easeIn(conv));
                        drawOrb(hx + Math.cos(a) * rad, hy + Math.sin(a) * rad * 0.7, 6, pal, 1 - conv * 0.5, animTime + i);
                    }
                }
                if (t >= castAt - 0.03 && t <= hitAt + 0.1) {
                    const bk = phase(t, castAt - 0.03, 0.07);
                    const fade = 1 - phase(t, hitAt, 0.09);
                    const w = (15 + Math.sin(animTime * 46) * 5) * (0.3 + easeOut(bk) * 0.7) * fade;
                    const x0 = hx, y0 = hy, x1 = ex - 10, y1 = 124;
                    drawBeam(x0, y0, x1, y1, w, pal, fade);
                    for (let i = 0; i < 5; i++) {
                        const off = Math.sin(animTime * 34 + i * 1.7) * (10 + i * 3);
                        drawBeam(x0, y0 + off * 0.35, x1, y1 + off, Math.max(1, w * 0.16), { main: pal.light, light: [255, 255, 255], glow: pal.glow }, 0.55 * fade);
                    }
                    drawLightning(x0, y0, x1, y1, 2.2, [200, 225, 255], 0.85 * fade, Math.floor(animTime * 30), 26);
                    drawLightning(x0, y0, x1, y1, 1.5, [255, 255, 255], 0.9 * fade, Math.floor(animTime * 30) + 77, 34);
                    // Anillos viajando por el haz
                    for (let i = 0; i < 4; i++) {
                        const u = (animTime * 2.6 + i * 0.25) % 1;
                        const rx = lerp(x0, x1, u);
                        offCtx.save();
                        offCtx.strokeStyle = rgb(255, 255, 255, 0.65 * fade * (0.4 + 0.6 * (1 - u)));
                        offCtx.lineWidth = 3;
                        offCtx.beginPath(); offCtx.ellipse(rx, y0, 8 + w * 0.3, 20 + w * 0.5, 0, 0, Math.PI * 2); offCtx.stroke();
                        offCtx.restore();
                    }
                    drawRadialGlow(x0, y0, 34 + w, pal.glow[0], pal.glow[1], pal.glow[2], 0.8 * fade);
                    drawRadialGlow(x1, y1, 50 + w, pal.glow[0], pal.glow[1], pal.glow[2], 0.75 * fade);
                }
                const nk = phase(t, hitAt - 0.045, 0.5);
                if (nk > 0 && nk < 1) drawImpactBurst(ex - 8, 124, nk, pal, true);
                const nk2 = phase(t, hitAt + 0.02, 0.42);
                if (nk2 > 0 && nk2 < 1) drawImpactBurst(ex - 4, 132, nk2, pal, false);
                return;
            }
            const mp = mageProjectile(fx);
            if (t >= mp.castAt && t <= fx.hitAt + 0.03) {
                const u = clamp01((t - mp.castAt) / Math.max(0.05, mp.travel));
                const r = action === 'heavy' ? 19 : 13;
                for (let j = 6; j >= 1; j--) {
                    const uu = clamp01(u - j * 0.05);
                    const pp = mp.posAt(uu);
                    const rr = r * (1.15 - j * 0.11);
                    drawRadialGlow(pp.x, pp.y, rr * 2.3, pal.glow[0], pal.glow[1], pal.glow[2], 0.42 * (1 - j * 0.11));
                    offCtx.fillStyle = rgb(pal.main[0], pal.main[1], pal.main[2], 0.55 * (1 - j * 0.1));
                    offCtx.beginPath(); offCtx.arc(pp.x, pp.y, rr, 0, Math.PI * 2); offCtx.fill();
                    if (j <= 3) { offCtx.fillStyle = rgb(255, 255, 255, 0.7 * (1 - j * 0.2)); offCtx.beginPath(); offCtx.arc(pp.x, pp.y, rr * 0.4, 0, Math.PI * 2); offCtx.fill(); }
                }
                const cur = mp.posAt(u);
                drawOrb(cur.x, cur.y, r * (0.92 + 0.08 * Math.sin(animTime * 24)), pal, 1, animTime);
                for (let i = 0; i < 3; i++) {
                    const a = animTime * (10 + i * 2) + i * 2.1;
                    drawStarSpark(cur.x + Math.cos(a) * r * 1.6, cur.y + Math.sin(a) * r * 1.2, 6, [255, 255, 255], 0.8, a);
                }
            }
            const ik = phase(t, hitAt - 0.045, 0.46);
            if (ik > 0 && ik < 1) drawImpactBurst(ex - 8, 124, ik * (action === 'heavy' ? 1.1 : 1), pal, fx.crit || action === 'heavy');
            if (t > fx.hitAt && t < fx.hitAt + 0.5) {
                drawShockRing(ex - 6, 124, action === 'heavy' ? 100 : 84, action === 'heavy' ? 84 : 72, phase(t, fx.hitAt, 0.46), pal.light, 1);
            }
            if (action === 'heavy') {
                const ik2 = phase(t, fx.hitAt + 0.05, 0.44);
                if (ik2 > 0 && ik2 < 1) drawImpactBurst(ex - 2, 132, ik2, pal, false);
            }
        } else {
            if (action === 'attack') {
                const dk = phase(t, 0.04, 0.13);
                const fadeD = 1 - phase(t, hitAt + 0.05, 0.22);
                if (dk > 0 && fadeD > 0) drawDashStreaks(px + 16, px + 24 + 320 * easeIn(dk), 196, pal, 0.75 * fadeD);
                const sk = phase(t, 0.0, 0.3);
                if (sk > 0 && sk < 1) drawSmokePuff(px + 10, 196, sk, [120, 132, 124], 0.85);
                const k1 = phase(t, hitAt - 0.04, 0.22), k2 = phase(t, hitAt + 0.015, 0.22);
                if (k1 > 0 && k1 < 1) drawSlashX(eCx + 2, eCy, 86, k1, 0, 15 + (fx.crit ? 3 : 0), pal, 1);
                if (k2 > 0 && k2 < 1) drawSlashX(eCx + 2, eCy, 86, 0, k2, 15 + (fx.crit ? 3 : 0), pal, 1);
                const ik = phase(t, hitAt - 0.04, 0.4);
                if (ik > 0 && ik < 1) drawImpactBurst(eCx + 2, eCy, ik, pal, fx.crit);
            } else if (action === 'heavy') {
                const smokeIn = phase(t, 0, 0.26);
                if (smokeIn > 0 && smokeIn < 1) drawSmokePuff(px + 8, 192, smokeIn, [120, 132, 124], 0.95);
                const appearK = phase(t, 0.08, 0.22);
                if (appearK > 0 && appearK < 1) drawSmokePuff(ex + 96, 176, appearK, [130, 150, 132], 0.85);
                const dk = phase(t, 0.12, 0.13);
                const fadeD = 1 - phase(t, hitAt + 0.05, 0.22);
                if (dk > 0 && fadeD > 0) drawDashStreaks(ex + 92, ex + 92 - 210 * easeOut(dk), 190, pal, 0.8 * fadeD);
                const k1 = phase(t, hitAt - 0.05, 0.22), k2 = phase(t, hitAt + 0.01, 0.22);
                if (k1 > 0 && k1 < 1) drawSlashX(eCx + 4, eCy, 88, k1, 0, 17, pal, 1);
                if (k2 > 0 && k2 < 1) drawSlashX(eCx + 4, eCy, 88, 0, k2, 17, pal, 1);
                const k3 = phase(t, hitAt + 0.07, 0.22);
                if (k3 > 0 && k3 < 1) drawSlashArc(eCx + 4, eCy + 16, 70, 0.25, 2.95, 12, k3, pal.light, fadeK(k3), pal);
                const bk = phase(t, hitAt - 0.03, 0.34);
                if (bk > 0 && bk < 1) drawStreak(ex + 86, eCy + 2, ex - 34, eCy + 8, 10, pal.light, fadeK(bk));
                const ik = phase(t, hitAt - 0.04, 0.42);
                if (ik > 0 && ik < 1) drawImpactBurst(eCx + 4, eCy, ik, pal, true);
                const smokeOut = phase(t, 0.44, 0.26);
                if (smokeOut > 0 && smokeOut < 1) drawSmokePuff(ex + 96, 176, smokeOut, [130, 156, 134], 0.85);
                const homeK = phase(t, 0.62, 0.24);
                if (homeK > 0 && homeK < 1) drawSmokePuff(px + 8, 192, homeK, [120, 132, 124], 0.75);
            } else {
                const smokeIn = phase(t, 0, 0.28);
                if (smokeIn > 0 && smokeIn < 1) drawSmokePuff(px + 8, 192, smokeIn, [120, 132, 124], 1);
                const appearK = phase(t, 0.10, 0.26);
                if (appearK > 0 && appearK < 1) drawSmokePuff(ex + 98, 176, appearK, [130, 156, 134], 0.9);
                const dk = phase(t, 0.14, 0.16);
                const fadeD = 1 - phase(t, hitAt + 0.06, 0.26);
                if (dk > 0 && fadeD > 0) drawDashStreaks(ex + 94, ex + 94 - 160 * easeOut(dk), 168, pal, 0.85 * fadeD);
                const k1 = phase(t, hitAt - 0.05, 0.22), k2 = phase(t, hitAt + 0.01, 0.22);
                if (k1 > 0 && k1 < 1) drawSlashX(eCx + 6, eCy, 94, k1, 0, 19, pal, 1);
                if (k2 > 0 && k2 < 1) drawSlashX(eCx + 6, eCy, 94, 0, k2, 19, pal, 1);
                const sk = phase(t, hitAt - 0.035, 0.2);
                if (sk > 0 && sk < 1) drawStreak(ex + 50, eCy + 4, ex - 56, eCy + 12, 12, pal.light, fadeK(sk));
                const k3 = phase(t, hitAt + 0.06, 0.26);
                if (k3 > 0 && k3 < 1) drawSlashArc(eCx + 4, eCy + 14, 76, 0.3, 2.9, 13, k3, pal.light, fadeK(k3), pal);
                const ik = phase(t, hitAt - 0.045, 0.46);
                if (ik > 0 && ik < 1) drawImpactBurst(eCx + 4, eCy, ik * 1.05, pal, true);
                const pk = phase(t, hitAt, 0.42);
                if (pk > 0 && pk < 1) drawShockRing(ex + 4, eCy + 6, 76, 64, pk, [150, 230, 110], 0.85);
                const smokeOut = phase(t, 0.52, 0.24);
                if (smokeOut > 0 && smokeOut < 1) drawSmokePuff(ex + 98, 176, smokeOut, [130, 156, 134], 0.85);
                const homeK = phase(t, 0.68, 0.24);
                if (homeK > 0 && homeK < 1) drawSmokePuff(px + 8, 192, homeK, [120, 132, 124], 0.8);
            }
        }
    }

    function drawEnemyFx(fx, t, pal, ePose, pPose) {
        const px = COMBAT_LAYOUT.px, ex = COMBAT_LAYOUT.ex;
        const flags = fx.flags;
        const hitAt = fx.hitAt;
        const pCx = px + 4, pCy = 136;

        if (flags.enemyStunned && (hitAt < 0 || t >= hitAt - 0.02)) {
            const k = hitAt >= 0 ? phase(t, hitAt, 0.22) : 1;
            if (k > 0.2) drawStunStars(ex + ePose.dx, 56 + ePose.dy, animTime, clamp01(k * 1.4) * ePose.alpha);
        }
        if (flags.ignoredShield && hitAt >= 0 && t >= hitAt) {
            const k = phase(t, hitAt, 0.42);
            drawShockRing(ex, 124, 64, 68, k, [170, 235, 255], 0.9);
            drawShockRing(ex, 124, 40, 44, clamp01(k * 1.2), [255, 255, 255], 0.7);
        }
        if (flags.enemyDead && hitAt >= 0 && t >= hitAt) {
            // Estallido de ceniza y luz al caer
            const bk = phase(t, hitAt - 0.02, 0.5);
            if (bk > 0 && bk < 1) drawImpactBurst(ex, 126, bk, { light: [255, 220, 170], glow: [255, 130, 70] }, fx.crit);
            const k = phase(t, hitAt + 0.1, 0.74);
            if (k > 0 && k < 1) {
                drawDustBurst(ex + 6, 214, k, 1, 1);
                drawDustBurst(ex + 14, 214, Math.max(0, k - 0.12), -1, 0.8);
                for (let i = 0; i < 16; i++) {
                    const u = clamp01(k * 1.5 - i * 0.03);
                    if (u <= 0) continue;
                    const ax = ex - 36 + ((i * 37) % 72);
                    const ay = 158 - u * 130 - (i % 4) * 8;
                    fillRect(Math.round(ax + Math.sin(u * 6 + i) * 9), Math.round(ay), 3 + (i % 2), 3, 255, 190 - (i % 3) * 50, 110, 0.85 * (1 - u));
                }
            }
        }
        if (!flags.enemyActs || t < fx.enemyStart) return;
        const et = t - fx.enemyStart;

        if (fx.eType === 'lunge' || fx.eType === 'heavy') {
            const heavy = fx.eType === 'heavy';
            const col = heavy ? [255, 150, 90] : [255, 210, 170];
            if (et >= 0.10 && et < fx.eHit + 0.06) {
                const a = 1 - phase(et, fx.eHit, 0.3);
                drawSpeedLines(70, 230, (heavy ? 0.42 : 0.3) * a, col, true, heavy ? 2.2 : 4.4);
            }
            const k = phase(et, fx.eHit - 0.065, 0.26);
            if (k > 0 && k < 1) {
                const w = heavy ? 21 : 14;
                const cx = pCx + 30, cy = pCy - 6;
                drawSlashArc(cx, cy, heavy ? 74 : 62, -2.45, 0.65, w, k, col, fadeK(k), { glow: [255, 90, 60] });
                drawSlashArc(cx - 4, cy + 8, heavy ? 60 : 50, 0.7, 3.5, w * 0.7, clamp01(k * 1.15), col, fadeK(k) * 0.85, { glow: [255, 110, 70] });
                if (heavy) drawSlashArc(cx - 6, cy + 2, 86, -1.3, 1.9, w * 0.75, clamp01(k * 0.95), [255, 224, 150], fadeK(k), { glow: [255, 130, 60] });
            }
            if (heavy && et >= fx.eHit) {
                const dk = phase(et, fx.eHit, 0.4);
                if (dk > 0 && dk < 1) { drawDustBurst(px - 4, 214, dk, -1, 0.9); drawDustBurst(px + 22, 214, dk, 1, 0.9); }
            }
        } else if (fx.eType === 'venom') {
            const k = phase(et, 0.16, Math.max(0.05, fx.eHit - 0.16));
            if (k > 0 && k < 1) {
                const sx = ex - 40, sy = 114, tx = px + 26, ty = 128;
                for (let j = 4; j >= 1; j--) {
                    const uu = clamp01(k - j * 0.06);
                    const xx = lerp(sx, tx, uu), yy = lerp(sy, ty, uu) - Math.sin(uu * Math.PI) * 54;
                    drawRadialGlow(xx, yy, 15 - j * 2, 120, 220, 90, 0.4);
                    offCtx.fillStyle = rgb(140, 230, 100, 0.5);
                    offCtx.beginPath(); offCtx.arc(xx, yy, 7 - j, 0, Math.PI * 2); offCtx.fill();
                }
                const gx = lerp(sx, tx, k), gy = lerp(sy, ty, k) - Math.sin(k * Math.PI) * 54;
                drawOrb(gx, gy, 13 + Math.sin(animTime * 20) * 1.5, { main: [110, 210, 80], light: [210, 255, 170], glow: [110, 230, 90] }, 1, animTime);
                for (let d = 0; d < 3; d++) {
                    const uu = clamp01(k - d * 0.09);
                    const dxp = lerp(sx, tx, uu), dyp = lerp(sy, ty, uu) - Math.sin(uu * Math.PI) * 54 + 12 + d * 6;
                    fillRect(Math.round(dxp), Math.round(dyp + (animTime * 30 + d * 5) % 8), 3, 4, 140, 230, 100, 0.7);
                }
            }
            if (fx.hitPlayerAt >= 0 && t >= fx.hitPlayerAt) {
                const sk = phase(t, fx.hitPlayerAt, 0.4);
                if (sk > 0 && sk < 1) drawShockRing(pCx + 2, 136, 46, 50, sk, [150, 230, 110], 0.9);
            }
        } else if (fx.eType === 'breath') {
            const mouthX = ex - 34 + ePose.dx, mouthY = 116 + ePose.dy;
            if (et < 0.34) {
                // Aspiración: brasas que convergen en la boca
                for (let i = 0; i < 6; i++) {
                    const u = ((et * 3.4 + i * 0.19) % 1);
                    const a = i * 1.05 + et * 4;
                    const rad = 62 * (1 - u);
                    fillRect(Math.round(mouthX - 8 + Math.cos(a) * rad), Math.round(mouthY + Math.sin(a) * rad * 0.6), 3, 3, 255, 170, 70, 0.8 * u);
                }
            }
            const bk = phase(et, 0.28, 0.16);
            const fade = 1 - phase(et, 0.92, 0.24);
            drawRadialGlow(mouthX, mouthY, 42 + Math.sin(animTime * 22) * 6, 255, 160, 50, 0.55 * clamp01(bk * 2) * fade + 0.3 * ePose.charge);
            if (bk > 0 && fade > 0) {
                drawBreathCone(mouthX, mouthY, 486, bk, fade, animTime);
                for (let i = 0; i < 4; i++) {
                    const fx0 = lerp(mouthX - 40, px + 20, i / 4);
                    fillRect(Math.round(fx0), 206 - (i % 2) * 4, 14, 8, 255, 140 + i * 18, 50, 0.5 * fade * bk);
                }
            }
        }
    }

    function drawPlayerShield(fx, t) {
        if (!fx.flags.defending) return;
        const px = COMBAT_LAYOUT.px;
        const k = phase(t, 0.02, 0.22);
        const alpha = clamp01(easeOutBack(k)) * (1 - phase(t, fx.dur - 0.28, 0.26));
        if (alpha <= 0.01) return;
        const rip = fx.hitPlayerAt >= 0 ? phase(t, fx.hitPlayerAt, 0.36) : 0;
        const ripple = (rip > 0 && rip < 1) ? Math.sin(rip * Math.PI) : 0;
        drawBubble(px, 140, 58 + ripple * 7, 64 + ripple * 7, [120, 205, 255], alpha, animTime);
        // Aro de runas a los pies
        drawShockRing(px, 212, 62, 14, phase(t, 0.0, 0.5) || 0.5, [130, 210, 255], 0.35 * alpha);
        for (let i = 0; i < 5; i++) {
            const u = (animTime * 0.9 + i * 0.2) % 1;
            fillRect(Math.round(px - 34 + i * 17 + Math.sin(u * 6 + i) * 5), Math.round(196 - u * 76), 3, 3, 170, 230, 255, 0.55 * alpha * (1 - u));
        }
        if (ripple > 0.02) {
            drawShockRing(px + 26, 140, 38, 44, rip, [180, 235, 255], ripple);
            drawShockRing(px + 26, 140, 20, 24, clamp01(rip * 1.2), [255, 255, 255], ripple * 0.8);
            drawRadialGlow(px + 28, 140, 38, 200, 240, 255, 0.55 * ripple);
        }
    }

    function drawCombat() {
        const px = COMBAT_LAYOUT.px, py = COMBAT_LAYOUT.py;
        const ex = COMBAT_LAYOUT.ex, ey = COMBAT_LAYOUT.ey;
        const fx = combatFx;
        const t = fx ? fx.t : 0;
        const cls = fx ? fx.cls : classKey(state.playerClass);
        const pal = fx ? fx.pal : CLASS_FX[cls];
        const F = fx ? fx.flags : { enemyDodged: false, playerDodged: false, enemyStunned: false, ignoredShield: false, shieldActive: false, enemyEnraged: false, bossUnleashing: false, defending: false, enemyDead: false, enemyActs: false };
        // Aro de habilidad lista (jugador)
        if ((state.skillUses || 0) > 0) {
            let pulse = 0.3 + Math.sin(animTime * 2.5) * 0.18;
            offCtx.strokeStyle = rgb(120, 200, 255, pulse);
            offCtx.lineWidth = 2;
            offCtx.beginPath();
            offCtx.ellipse(px, 202, 52 + Math.sin(animTime * 2.5) * 3, 11, 0, 0, Math.PI * 2);
            offCtx.stroke();
        }

        // Efectos en el suelo (círculos mágicos, grietas, ondas)
        if (fx) drawGroundFx(fx, t, pal);
        // Líneas de velocidad en el fondo
        if (fx) drawCombatBackFx(fx, t, pal);

        let pPose, ePose;
        if (fx) {
            pPose = playerPoseAt(fx, t);
            ePose = enemyPoseAt(fx, t);
            ePose.breathe = !ePose.charge && idlePose(1.9).breathe;
            // Las piernas siguen a la distancia recorrida: solo dan pasos mientras el cuerpo avanza por el suelo
            const prevT = Math.max(0, t - 1 / 60);
            const stride = function (pose, prevDx) {
                pose.walk = pose.dx * 0.16;
                pose.walkAmp = pose.dy > -6 ? clamp01(Math.abs(pose.dx - prevDx) * 60 / 140) : 0;
            };
            stride(pPose, playerPoseAt(fx, prevT).dx);
            stride(ePose, enemyPoseAt(fx, prevT).dx);
        } else {
            pPose = idlePose(0.6);
            ePose = idlePose(1.9);
        }
        pPose.rig = cls;
        const eKind = ePose.rig = enemyKind();
        ePose.seed = 1.9;
        if (fx) enemyLimbs(ePose, eKind, fx, t);
        if (!(fx && F.enemyDead) && ePose.vis) applyEnemyKind(ePose, eKind);
        const air = pPose.dy < 0 ? Math.min(1, -pPose.dy / 150) : 0;

        // Sombras
        // Sombras pegadas a los pies: el héroe pisa en y=200 y el enemigo, algo más al fondo, en y=172
        drawShadow(px + pPose.dx, 201, 44 * (1 - air * 0.4), 8 * (1 - air * 0.4), 0.45 * (1 - air * 0.5));
        if (ePose.vis && ePose.alpha > 0.05) drawShadow(ex + ePose.dx, 173, 40 * ePose.alpha, 7 * ePose.alpha, 0.45 * ePose.alpha);

        // Plataforma de luz del jugador y resplandor del enemigo
        drawRadialGlow(px, 184, 80, 255, 210, 130, 0.07);
        offCtx.fillStyle = rgb(255, 214, 140, 0.05);
        offCtx.beginPath();
        offCtx.ellipse(px, 202, 56, 12, 0, 0, Math.PI * 2);
        offCtx.fill();
        drawRadialGlow(ex + ePose.dx, 150, 92, 255, 90, 70, 0.09 + (F.enemyEnraged ? 0.06 + Math.sin(animTime * 7) * 0.03 : 0) + (F.shieldActive ? 0.04 : 0));

        // Aura del enemigo (enfurecido / jefe) y burbuja de escudo tras él
        if (F.enemyEnraged && !F.enemyDead && ePose.vis) drawEnemyAura(ex + ePose.dx, 158, pal, animTime, ePose.alpha, true);
        if (F.shieldActive && !(F.ignoredShield && fx && t > fx.hitAt) && ePose.vis) {
            drawBubble(ex + ePose.dx, 124, 56, 60, [120, 205, 255], 0.55 * ePose.alpha, animTime);
        }
        // Aura de carga del héroe (cuerpo a cuerpo)
        if (fx && pPose.charge > 0.25 && fx.cls !== 'mage' && pPose.vis) {
            drawRadialGlow(px + pPose.dx, 142 + pPose.dy, 58 + 14 * pPose.charge, pal.glow[0], pal.glow[1], pal.glow[2], 0.2 * pPose.charge);
        }

        // Enemigo (sprite animado por bandas)
        if (state.enemySprite && ePose.vis && ePose.alpha > 0.02) {
            const ecx = ex + ePose.dx, ecy = 124 + ePose.dy;
            let eFlash = 0, eFlashCol = [255, 255, 255];
            if (fx && fx.hitAt >= 0 && !F.enemyDodged && t >= fx.hitAt && t < fx.hitAt + 0.3) {
                eFlash = 1 - (t - fx.hitAt) / 0.3;
                if (fx.crit) { eFlashCol = [255, 232, 140]; eFlash = Math.min(1, eFlash * 1.25); }
            }
            if (animState.hit > 0) eFlash = Math.max(eFlash, Math.min(1, animState.hit / 0.46));
            // El destello sale de la propia pose: sigue al sprite aunque esté inclinado o a media zancada
            drawSpriteFlex(state.enemySprite, ecx, ecy, 0, 0, 96, 96, ePose, { flash: [eFlashCol[0], eFlashCol[1], eFlashCol[2], Math.min(1, eFlash * 0.85)] });
        }

        // Jugador: estelas fantasma y sprite animado por bandas
        if (state.playerSprite) {
            if (pPose.ghosts > 0 && fx && fx.cls !== 'mage') {
                const gCol = cls === 'rogue' ? [120, 230, 140] : [255, 170, 110];
                for (let g = 5; g >= 1; g--) {
                    const tp = t - g * 0.028;
                    if (tp <= 0) continue;
                    const gp = playerPoseAt(fx, tp);
                    if (!gp.vis) continue;
                    const ga = (0.34 - g * 0.05) * (1 - phase(t, fx.pDur - 0.14, 0.14));
                    if (ga <= 0.01) continue;
                    gp.rig = cls;
                    drawSpriteFlex(state.playerSprite, px + gp.dx, py + gp.dy + 100, 0, -40, 120, 120, gp, { tint: gCol, alpha: ga * Math.max(pPose.ghosts, 0.4) });
                }
            }
            if (pPose.vis && pPose.alpha > 0.02) {
                const pShake = animState.hitPlayer > 0 ? Math.sin(animState.hitPlayer * 52) * 7 : 0;
                const pvx = px + pPose.dx + pShake, pvy = py + pPose.dy + 100;
                drawSpriteFlex(state.playerSprite, pvx, pvy, 0, -40, 120, 120, pPose, { flash: [255, 80, 60, Math.min(1, animState.hitPlayer / 0.48) * 0.7] });
            }
        }

        // Efectos de ataque, impactos y burbuja de defensa
        if (fx) {
            drawPlayerFx(fx, t, pal);
            drawEnemyFx(fx, t, pal, ePose, pPose);
            drawPlayerShield(fx, t);
        }
        drawFloatTexts();

        // HUD: nombres, barras de vida, intención, ronda y habilidad
        offCtx.font = 'bold 12px monospace';
        offCtx.textAlign = 'center';
        textShadow(state.playerName || '', px, py + 130, rgb(230, 236, 248));
        textShadow(state.enemyName || '', ex, ey + 106, rgb(245, 92, 88));
        if (state.playerHpBar) drawHpBar(px - 60, py + 137, 120, 10, state.playerHpBar.current, state.playerHpBar.max, COLORS.hpGreen);
        if (state.enemyHpBar) drawHpBar(ex - 60, ey + 112, 120, 10, state.enemyHpBar.current, state.enemyHpBar.max, COLORS.hpRed);
        if (state.enemyIntent) {
            let danger = state.enemyIntent.indexOf('Aliento') >= 0 || state.enemyIntent.indexOf('BREATH') >= 0 || state.enemyIntent.indexOf('Breath') >= 0;
            offCtx.fillStyle = rgb(8, 10, 22, 0.55);
            offCtx.fillRect(ex - 100, ey + 126, 200, 16);
            offCtx.font = (danger ? 'bold ' : '') + '10px monospace';
            offCtx.textAlign = 'center';
            textShadow(L('Intención: ', 'Intent: ') + state.enemyIntent, ex, ey + 138, danger ? rgb(255, 120, 66) : rgb(180, 202, 236));
        }
        offCtx.fillStyle = rgb(8, 10, 22, 0.6);
        offCtx.fillRect(W / 2 - 46, 8, 92, 19);
        offCtx.strokeStyle = rgb(96, 114, 152, 0.45);
        offCtx.lineWidth = 1;
        offCtx.strokeRect(W / 2 - 46.5, 8.5, 92, 19);
        offCtx.font = '11px monospace';
        offCtx.textAlign = 'center';
        textShadow(L('Ronda ', 'Round ') + (state.combatRound || 0), W / 2, 22, rgb(200, 212, 236));
        if (state.skillName) {
            offCtx.font = '10px monospace';
            offCtx.textAlign = 'center';
            textShadow(state.skillName + ': ' + (state.skillUses || 0) + L(' uso', ' use'), px, py + 162, (state.skillUses || 0) > 0 ? rgb(170, 224, 255) : rgb(116, 122, 144));
        }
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
        offCtx.drawImage(tmp, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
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
