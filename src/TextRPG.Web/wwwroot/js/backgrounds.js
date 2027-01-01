// Fondos en píxel art procedural. Cada escena se pinta una sola vez a 400×225 (1 texel = 2 px del
// lienzo de juego, el mismo grano que los sprites) y encima van solo las capas animadas del fotograma.
(function () {
    'use strict';
    const BW = 400, BH = 225, HZ = 75;   // HZ: fila del horizonte; debajo está el suelo que pisan los personajes
    const R = Math.round, PI = Math.PI;
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

    // ── Azar determinista y ruido ────────────────────────────────────────────
    function hash(x, y, s) {
        let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    function vnoise(x, y, s) {
        const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    function fbm(x, y, s, oct) {
        let v = 0, a = 0.5, t = 0;
        for (let i = 0; i < (oct || 4); i++) { v += vnoise(x, y, s + i * 17) * a; t += a; a *= 0.5; x *= 2; y *= 2; }
        return v / t;
    }
    const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const bayer = (x, y) => (B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;   // tramado ordenado 4×4

    // ── Lienzo de texels ─────────────────────────────────────────────────────
    let buf = null;
    const pack = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
    const hex = h => { const n = parseInt(h, 16); return pack(n >> 16, (n >> 8) & 255, n & 255); };
    const pal = s => s.split(' ').map(hex);
    function mix(a, b, t) {
        const ar = a & 255, ag = (a >> 8) & 255, ab = (a >> 16) & 255;
        return pack((ar + ((b & 255) - ar) * t) | 0, (ag + (((b >> 8) & 255) - ag) * t) | 0, (ab + (((b >> 16) & 255) - ab) * t) | 0);
    }
    const inb = (x, y) => x >= 0 && x < BW && y >= 0 && y < BH;
    function put(x, y, c) { x = R(x); y = R(y); if (inb(x, y)) buf[y * BW + x] = c; }
    function get(x, y) { return buf[clamp(R(y), 0, BH - 1) * BW + clamp(R(x), 0, BW - 1)]; }
    function tint(x, y, c, a) { x = R(x); y = R(y); if (a > 0 && inb(x, y)) buf[y * BW + x] = mix(buf[y * BW + x], c, a > 1 ? 1 : a); }
    function rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); }
    function shade(x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) tint(x + i, y + j, c, a); }
    // Degradado con tramado entre dos tonos vecinos de la paleta (oscuro → claro)
    function ramp(p, v, x, y) { const f = clamp(v, 0, 0.9999) * (p.length - 1), i = f | 0; return p[i + (f - i > bayer(x, y) ? 1 : 0)]; }
    function step(p, v) { return p[clamp((v * p.length) | 0, 0, p.length - 1)]; }
    function ellipse(cx, cy, rx, ry, c) {
        for (let y = -ry; y <= ry; y++) { const w = R(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5))))); rect(cx - w, cy + y, w * 2 + 1, 1, c); }
    }
    function line(x0, y0, x1, y1, c) {
        x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1);
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        for (let e = dx + dy; ;) {
            put(x0, y0, c);
            if (x0 === x1 && y0 === y1) break;
            const e2 = 2 * e;
            if (e2 >= dy) { e += dy; x0 += sx; }
            if (e2 <= dx) { e += dx; y0 += sy; }
        }
    }
    // Luz en bandas con tramado: aclara lo que ya hay pintado
    function glow(cx, cy, r, c, k, ry) {
        ry = ry || r;
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            const d = Math.hypot((x - cx) / r, (y - cy) / ry);
            if (d < 1) tint(x, y, c, Math.floor(k * (1 - d) * (1 - d) * 8 + bayer(x, y)) / 8);
        }
    }

    // ── Piezas de paisaje ────────────────────────────────────────────────────
    function sky(p, y0, y1, pow) {
        for (let y = y0; y < y1; y++) for (let x = 0; x < BW; x++)
            put(x, y, ramp(p, Math.pow((y - y0) / (y1 - y0), pow || 1) + (fbm(x / 50, y / 9, 7, 2) - 0.5) * 0.06, x, y));
    }
    function stars(S, n, seed, yMax, c) {
        for (let i = 0; i < n; i++) {
            const x = (hash(i, 1, seed) * BW) | 0, y = (hash(i, 2, seed) * hash(i, 3, seed) * yMax) | 0;
            const col = mix(get(x, y), c, 0.35 + hash(i, 4, seed) * 0.65);
            put(x, y, col);
            if (i % 8 === 0) { tint(x - 1, y, c, 0.3); tint(x + 1, y, c, 0.3); tint(x, y - 1, c, 0.3); tint(x, y + 1, c, 0.3); }
            S.stars.push([x, y, col]);
        }
    }
    // Nubes por umbral de ruido; under = la luz llega desde abajo (sol en el horizonte)
    function clouds(y0, y1, seed, th, p, under) {
        const den = (x, y) => fbm(x / 46, y / 10, seed, 4) * Math.sin(PI * clamp((y - y0) / (y1 - y0), 0, 1));
        for (let y = y0; y < y1; y++) for (let x = 0; x < BW; x++) {
            const n = den(x, y);
            if (n > th) put(x, y, step(p, 0.5 + (n - den(x, y + (under ? 3 : -3))) * 7 + (n - th) * 1.5));
        }
    }
    function mountains(seed, base, amp, scale, p, o) {
        const h = [];
        for (let x = -1; x <= BW; x++) {
            const r = 1 - Math.abs(fbm(x / scale, 0.5, seed, 4) * 2 - 1);
            const a = amp * (o.gap ? clamp(Math.abs(x - o.gap) / 70, 0.08, 1) : 1);   // gap: valle por el que asoma el sol
            h.push(base - a * clamp((r - 0.5) / 0.5, 0, 1) - vnoise(x / 5, 0, seed + 9) * 2);
        }
        for (let x = 0; x < BW; x++) {
            const top = R(h[x + 1]), slope = h[x + 2] - h[x], lit = (slope > 0) === !!o.right;
            for (let y = top; y < o.to; y++) {
                const dp = y - top, f = vnoise((x + dp * (slope > 0 ? -0.8 : 0.8)) / 6, dp / 12, seed + 3);
                if (o.snow && top < base - amp * 0.5 && dp < 7 * (0.3 + f)) put(x, y, o.snow[lit ? 0 : 1]);
                else put(x, y, ramp(p, (lit ? 0.72 : 0.3) + (f - 0.5) * 0.5 - dp / (amp * 3), x, y));
            }
        }
    }
    function hills(seed, base, amp, scale, p, to) {
        const h = [];
        for (let x = 0; x < BW; x++) {
            h.push(R(base - amp * fbm(x / scale, 0.3, seed, 3)));
            for (let y = h[x]; y < to; y++) put(x, y, ramp(p, 0.75 - (y - h[x]) / 14 + (vnoise(x / 6, y / 4, seed) - 0.5) * 0.35, x, y));
        }
        return h;
    }
    function haze(y0, y1, c, k) {
        for (let y = y0; y < y1; y++) for (let x = 0; x < BW; x++) { const a = k * (y - y0) / (y1 - y0); tint(x, y, c, Math.floor(a * 6 + bayer(x, y)) / 6); }
    }
    function pine(cx, base, h, p, seed) {
        const tiers = Math.max(2, (h / 4) | 0);
        for (let r = 0; r < h - 1; r++) {
            const tr = (r * tiers / (h - 1)) % 1, w = R(h * 0.34 * (r / h) * (0.45 + 0.55 * tr) + tr);
            for (let i = -w; i <= w; i++) put(cx + i, base - h + r, step(p, 0.5 - (i / (w + 1)) * 0.4 + (hash(cx + i, r, seed) - 0.5) * 0.35));
        }
        put(cx, base - 1, p[0]);
    }
    // Copa o arbusto: racimos de hojas con la luz desde arriba (lx: -1 izquierda, 1 derecha)
    function foliage(cx, cy, rx, ry, p, seed, lx) {
        for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
            const nx = (x - cx) / rx, ny = (y - cy) / ry;
            if (nx * nx + ny * ny + (vnoise(x / 2.2, y / 2.2, seed) - 0.5) * 0.7 > 1) continue;
            put(x, y, step(p, 0.5 - ny * 0.34 + nx * (lx || -1) * 0.16 + (vnoise(x / 3.1 + 40, y / 2.6, seed + 5) - 0.5) * 0.6));
        }
    }
    function rock(cx, base, w, h, p, seed) {
        for (let y = -h; y <= 0; y++) for (let x = -w; x <= w; x++) {
            const nx = x / w, ny = -y / h, X = cx + x, Y = base + y;
            if (nx * nx + ny * ny + (vnoise(X / 3, Y / 3, seed) - 0.5) * 0.5 > 1) continue;
            put(X, Y, y === 0 ? p[0] : step(p, 0.42 + ny * 0.38 - nx * 0.26 + (vnoise((X + Y) / 4, (X - Y) / 5, seed + 2) - 0.5) * 0.45));
        }
    }
    function tuft(x, y, s, c, c2) {
        for (let k = 0; k < s; k++) put(x, y - k, c);
        for (let k = 0; k < s - 1; k++) put(x - 1, y - k, c2);
        for (let k = 0; k < s - 2; k++) put(x + 1, y - k, c2);
        if (s > 3) { put(x - 2, y - s + 2, c2); put(x + 2, y - s + 3, c); }
    }
    function flower(x, y, big, c, stem, core) {
        put(x, y, stem);
        if (!big) { put(x, y - 1, c); return; }
        put(x, y - 1, stem); put(x, y - 3, c); put(x - 1, y - 2, c); put(x + 1, y - 2, c); put(x, y - 2, core);
    }
    // Rama que se bifurca; devuelve las puntas para colgar musgo o hojas
    function branch(x, y, ang, len, w, c, depth, seed, tips) {
        for (let k = 0; k < len; k++) {
            const ww = Math.max(1, R(w * (1 - k / len * 0.45)));
            rect(R(x - ww / 2), R(y), ww, 1, c);
            if (Math.abs(Math.cos(ang)) > 0.7) put(x, y + 1, c);
            ang += (hash(k, depth, seed) - 0.5) * 0.2;
            x += Math.cos(ang); y -= Math.sin(ang);
        }
        if (tips) tips.push([R(x), R(y)]);
        if (depth > 0) {
            branch(x, y, ang + 0.35 + hash(depth, 1, seed) * 0.5, len * 0.62, w * 0.6, c, depth - 1, seed + 7, tips);
            branch(x, y, ang - 0.35 - hash(depth, 2, seed) * 0.5, len * 0.66, w * 0.6, c, depth - 1, seed + 13, tips);
        }
    }

    // Plano del suelo en perspectiva: de (columna, fila) a coordenadas de mundo
    const gd = y => y - HZ + 1.5, gX = (x, y) => (x - 200) * 40 / gd(y), gZ = y => 3200 / gd(y);
    // El ruido del suelo se apaga hacia el horizonte: allí una fila abarca demasiado mundo y solo haría grano
    const gnoise = (x, y, size, seed) => 0.5 + (fbm(gX(x, y) / size, gZ(y) / size, seed, 3) - 0.5) * 1.7 * clamp(gd(y) / 12, 0.2, 1);

    // ── Capas animadas (sobre el contexto 2D del fotograma, en texels) ───────
    function fill(g, x, y, w, h, css, a) {
        g.globalAlpha = a === undefined ? 1 : clamp(a, 0, 1);
        g.fillStyle = css;
        g.fillRect(R(x), R(y), w, h);
        g.globalAlpha = 1;
    }
    const tick = (t, fps) => Math.floor(t * fps) / fps;   // el fuego y el agua cambian a saltos, como una animación dibujada
    function flame(g, x, y, t, s, seed) {
        const q = tick(t, 10);
        for (let i = -s; i <= s; i++) {
            const k = 1 - Math.abs(i) / (s + 1), h = R(s * 2.4 * k * (0.62 + 0.38 * Math.sin(q * 13 + i * 1.9 + seed)));
            if (h < 1) continue;
            fill(g, x + i, y - h, 1, h, '#e2501c');
            fill(g, x + i, y - R(h * 0.62), 1, R(h * 0.62), '#ffae2c');
            if (h > 2) fill(g, x + i, y - R(h * 0.3), 1, R(h * 0.3), '#fff2b0');
        }
    }
    function halo(g, x, y, r, css, t, seed) {   // resplandor que late en tres bandas
        const a = 0.05 + 0.025 * Math.sin(tick(t, 10) * 9 + seed);
        for (let k = 3; k >= 1; k--) {
            const rr = R(r * k / 3);
            g.globalAlpha = a; g.fillStyle = css;
            for (let j = -rr; j <= rr; j++) { const w = R(Math.sqrt(rr * rr - j * j)); g.fillRect(x - w, y + j, w * 2 + 1, 1); }
        }
        g.globalAlpha = 1;
    }
    function embers(g, t, x, y, n, seed) {
        for (let i = 0; i < n; i++) {
            const age = (t * (0.25 + hash(i, 1, seed) * 0.2) + hash(i, 2, seed)) % 1;
            fill(g, x + Math.sin(age * 7 + i) * 3 + (hash(i, 3, seed) - 0.5) * 4, y - age * 26, 1, 1, age < 0.5 ? '#ffd070' : '#ff7a2a', 1 - age);
        }
    }
    function smoke(g, t, x, y) {
        for (let k = 0; k < 6; k++) {
            const age = (t * 0.16 + k / 6) % 1, s = 1 + R(age * 3);
            fill(g, x + Math.sin(age * 5 + k) * 2 + age * 9 - s / 2, y - age * 24 - s / 2, s, s, '#cbb8c8', (1 - age) * 0.42);
        }
    }
    function twinkle(g, t, S) {
        for (let i = 0; i < S.stars.length; i += 2) if (Math.sin(t * (1.2 + (i % 7) * 0.3) + i * 2.1) > 0.86) fill(g, S.stars[i][0], S.stars[i][1], 1, 1, '#ffffff');
    }
    function fireflies(g, t, n, seed, x0, y0, w, h, css) {
        for (let i = 0; i < n; i++) {
            const ph = hash(i, 1, seed) * 6.28, bl = Math.sin(t * (1.1 + hash(i, 2, seed)) + ph);
            if (bl < 0.1) continue;
            const x = R(x0 + hash(i, 3, seed) * w + Math.sin(t * 0.4 + ph) * 9 + Math.sin(t * 0.9 + i) * 4);
            const y = R(y0 + hash(i, 4, seed) * h + Math.cos(t * 0.5 + ph * 2) * 6);
            fill(g, x, y, 1, 1, css);
            if (bl > 0.6) { fill(g, x - 1, y, 3, 1, css, 0.3); fill(g, x, y - 1, 1, 3, css, 0.3); }
        }
    }
    function motes(g, t, n, seed, x0, y0, w, h, css, vx, vy) {
        for (let i = 0; i < n; i++) {
            const x = x0 + ((hash(i, 1, seed) * w + t * vx * (0.5 + hash(i, 2, seed)) + Math.sin(t * 0.6 + i) * 5) % w + w) % w;
            const y = y0 + ((hash(i, 3, seed) * h + t * vy * (0.5 + hash(i, 4, seed)) + Math.cos(t * 0.5 + i * 2) * 4) % h + h) % h;
            fill(g, x, y, 1, 1, css, 0.25 + 0.5 * Math.abs(Math.sin(t * 0.8 + i * 1.3)));
        }
    }
    function birds(g, t, n, seed, y0, css) {
        for (let i = 0; i < n; i++) {
            const x = R(((hash(i, 1, seed) * BW + t * (7 + hash(i, 2, seed) * 5)) % (BW + 20)) - 10);
            const y = R(y0 + hash(i, 3, seed) * 22 + Math.sin(t * 0.7 + i) * 3), up = Math.sin(tick(t, 8) * 9 + i * 2) > 0 ? -1 : 1;
            fill(g, x, y, 1, 1, css); fill(g, x - 1, y + up, 1, 1, css); fill(g, x + 1, y + up, 1, 1, css);
            fill(g, x - 2, y + (up < 0 ? -1 : 2), 1, 1, css); fill(g, x + 2, y + (up < 0 ? -1 : 2), 1, 1, css);
        }
    }
    // Tira de niebla que se repite sin costura para deslizarla en horizontal
    function mistStrip(seed, h, css) {
        const c = document.createElement('canvas'); c.width = BW; c.height = h;
        const g = c.getContext('2d'); g.fillStyle = css;
        for (let y = 0; y < h; y++) for (let x = 0; x < BW; x++) {
            const n = fbm(x / 40, y / 6, seed, 3) * (1 - x / BW) + fbm((x - BW) / 40, y / 6, seed, 3) * (x / BW);
            if (n * Math.sin(PI * (y + 0.5) / h) > 0.34 + bayer(x, y) * 0.18) g.fillRect(x, y, 1, 1);
        }
        return c;
    }
    function drift(g, strip, y, off, a) {
        const o = R(((off % BW) + BW) % BW);
        g.globalAlpha = a; g.drawImage(strip, o - BW, y); g.drawImage(strip, o, y); g.globalAlpha = 1;
    }
    function ripple(g, t, x, y, period, seed, css) {
        const age = ((t + seed) % period) / 1.6;
        if (age > 1) return;
        const rx = R(1 + age * 7), ry = R(age * 2);
        fill(g, x - rx, y, 2, 1, css, 1 - age); fill(g, x + rx - 1, y, 2, 1, css, 1 - age);
        fill(g, x - rx + 2, y - ry, rx * 2 - 3, 1, css, (1 - age) * 0.6); fill(g, x - rx + 2, y + ry, rx * 2 - 3, 1, css, (1 - age) * 0.6);
    }

    const SCENES = {};

    // ═════════════════════════════ ALDEA AL ATARDECER ═════════════════════════
    SCENES.village = {
        paint(S) {
            const GRASS = pal('1b3630 23453a 2c583c 3b6e40 52883f 73a347'), PATH = pal('4a3530 5e4436 775841 8f6d4c a9855e c29e75');
            const STONE = pal('3c3850 524c66 6a647e 868098'), WOOD = pal('2a1c20 3e2a26 56392c 704c34 8c6440');
            const LIT = pal('ff9a2e ffbe46 ffdc6a fff4b0'), GLASS = pal('181c34 242c4c 3a4870');
            const beam = hex('2e1e22'), warm = hex('ffb65a');

            sky(pal('1b1440 2a1b56 43246a 6b2f78 9a3f78 c75a6a e8805a f6a95a fbd27a fdeaa8'), 0, HZ + 3, 1.2);
            stars(S, 50, 11, 30, hex('fff2d8'));
            glow(198, 70, 64, hex('ffe6a8'), 0.6);
            ellipse(198, 69, 11, 11, hex('fff8d0'));
            clouds(4, 52, 21, 0.5, pal('3a2458 5e3068 93456e d2685f f79a5c ffcf86'), true);
            mountains(31, 73, 42, 75, pal('43346e 54407e 6a4c8a 86608e'), { right: false, gap: 198, snow: [hex('f6c8a8'), hex('9484b4')], to: HZ + 3 });
            haze(48, HZ + 3, hex('f09a62'), 0.5);
            const hl = hills(47, 75, 13, 40, pal('2a2648 343056 403a62 504468'), HZ + 4);
            const PINE = pal('1a2240 222e4c 2c3c56 3a4c5e');
            for (let x = 2; x < BW; x += 3 + ((hash(x, 0, 5) * 4) | 0)) if (Math.abs(x - 198) > 14) pine(x, hl[x] + 2, 5 + ((hash(x, 1, 5) * 6) | 0), PINE, x);

            // Molino en la loma
            const mx = 380, my = 44;
            for (let r = 0; r < 26; r++) rect(mx - 3 - (r >> 2), my + r, 7 + (r >> 2) * 2, 1, step(STONE, 0.25 + (r % 5 === 0 ? 0 : 0.3)));
            for (let r = 0; r < 4; r++) rect(mx - 1 - r, my - 4 + r, 3 + r * 2, 1, WOOD[1]);
            rect(mx - 1, my + 6, 2, 3, LIT[1]); S.mill = [mx, my + 1];

            // Suelo: prado, camino principal y calle que se pierde hacia el sol
            const roadY = x => 97 + Math.sin(x / 55) * 2.5;
            const onRoad = (x, y) => Math.abs(y - roadY(x)) < 14 + (vnoise(x / 9, y / 5, 3) - 0.5) * 5
                || (y < 92 && Math.abs(x - 198) < 5 + (y - 76) * 2.6 + (vnoise(y / 2, x / 9, 4) - 0.5) * 3);
            for (let y = HZ + 3; y < BH; y++) for (let x = 0; x < BW; x++) {
                if (onRoad(x, y)) {
                    const h = hash(x, y, 9), rut = Math.abs(Math.abs(y - roadY(x) - 1) - 5) < 0.8 ? -0.12 : 0;
                    put(x, y, ramp(PATH, gnoise(x, y, 16, 8) * 0.8 + 0.1 + rut + (h > 0.985 ? 0.3 : h < 0.02 ? -0.3 : 0), x, y));
                } else put(x, y, ramp(GRASS, gnoise(x, y, 34, 6) * 0.85 + (onRoad(x, y - 1) ? -0.2 : 0) - clamp((y - 150) / 200, 0, 0.3), x, y));
            }
            glow(198, 82, 80, warm, 0.45, 12);
            for (let i = 0; i < 420; i++) {
                const x = (hash(i, 1, 14) * BW) | 0, y = (HZ + 5 + Math.pow(hash(i, 2, 14), 0.7) * (BH - HZ - 6)) | 0;
                if (onRoad(x, y) || onRoad(x, y - 2)) continue;
                const s = 2 + ((y - HZ) / 34) | 0;
                if (i % 5 === 0) flower(x, y, s > 3, [hex('f06060'), hex('ffd860'), hex('f4f0ff'), hex('c080f0')][i % 4], GRASS[2], hex('ffe890'));
                else tuft(x, y, s, GRASS[4 + (i & 1)], GRASS[3]);
            }

            // Tejados del fondo: segunda fila de casas en silueta
            const BACK = pal('2a2244 36294e 44305a 573a64');
            for (const b of [[46, 18, 30], [224, 18, 26], [312, 20, 34], [356, 18, 22]]) {
                rect(b[0], 79 - b[2], b[1], b[2], BACK[1]);
                for (let r = 0; r < 7; r++) rect(b[0] - 1 + r, 79 - b[2] - r, b[1] + 2 - r * 2, 1, r === 6 ? BACK[3] : BACK[r & 1 ? 2 : 0]);
                if (b[1] > 16) { rect(b[0] + 5, 79 - b[2] + 4, 2, 3, LIT[0]); S.lit.push([b[0] + 5, 79 - b[2] + 4, 2, 3]); }
            }

            // Casa de entramado: yeso, vigas, zócalo, ventanas, puerta, tejado de teja y chimenea
            const house = (x, base, w, h, o) => {
                const top = base - h, floor2 = h > 20 ? top + (h >> 1) - 1 : 0, rh = o.roofH, ROOF = o.roof;
                for (let j = top; j < base; j++) for (let i = x; i < x + w; i++)
                    put(i, j, ramp(o.wall, 0.6 - (j - top) / h * 0.3 + (vnoise(i / 3, j / 3, x) - 0.5) * 0.35, i, j));
                for (let j = base - 3; j < base; j++) for (let i = x; i < x + w; i++) {
                    const k = i + (j & 1) * 3;
                    put(i, j, j === base - 3 || k % 6 === 0 ? STONE[0] : step(STONE, 0.3 + hash((k / 6) | 0, j, x) * 0.6));
                }
                rect(x, top, 1, h - 3, beam); rect(x + w - 1, top, 1, h - 3, beam); rect(x, top, w, 1, beam);
                if (floor2) { rect(x, floor2, w, 1, beam); for (let k = 0; k < 5; k++) { put(x + 1 + k, floor2 - 1 - k, beam); put(x + w - 2 - k, floor2 - 1 - k, beam); } }
                const win = (wx, wy, lit) => {
                    rect(wx - 1, wy - 1, 7, 7, beam);
                    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++)
                        put(wx + i, wy + j, i === 2 || j === 2 ? beam : lit ? step(LIT, 0.3 + (1 - j / 5) * 0.45 + (i % 4 ? 0.2 : 0)) : step(GLASS, 0.2 + (i + j < 3 ? 0.6 : 0)));
                    rect(wx - 1, wy + 6, 7, 1, o.wall[o.wall.length - 1]);
                    if (lit) { S.lit.push([wx, wy, 5, 5]); S.glows.push([wx + 2, wy + 3]); }
                };
                const n = Math.max(1, ((w - 6) / 11) | 0), gap = (w - n * 7) / (n + 1);
                for (let k = 0; k < n; k++) {
                    const wx = R(x + gap + k * (7 + gap)) + 1;
                    if (floor2) win(wx, top + 3, hash(x, k, 21) > 0.35);
                    if (k === o.door) {
                        const dy = base - 12;
                        rect(wx - 1, dy, 7, 12, beam); rect(wx, dy - 1, 5, 1, beam);
                        for (let j = 0; j < 11; j++) for (let i = 0; i < 5; i++) put(wx + i, dy + 1 + j, step(WOOD, 0.35 + (i % 2) * 0.25 - j / 40));
                        put(wx + 3, dy + 6, LIT[2]); rect(wx - 2, base - 1, 9, 1, STONE[3]);
                    } else {
                        win(wx, base - 12, hash(x, k, 22) > 0.25);
                        for (let i = -1; i < 6; i++) { put(wx + i, base - 5, GRASS[3]); if (hash(wx + i, 0, 23) > 0.5) put(wx + i, base - 6, hex(i & 1 ? 'f06060' : 'ffd860')); }
                    }
                }
                if (o.gable) {
                    const cx = x + (w >> 1);
                    for (let r = 0; r <= rh; r++) {
                        const half = R((w / 2 + 2) * (1 - r / (rh + 1)));
                        for (let i = cx - half; i <= cx + half; i++) {
                            const edge = i - (cx - half) < 2 || cx + half - i < 2 || r === rh;
                            put(i, top - r, edge ? step(ROOF, r === rh ? 0.95 : 0.35 + (r & 1) * 0.25) : (i === cx || r === 2) ? beam : ramp(o.wall, 0.45 + (vnoise(i / 3, r / 3, x) - 0.5) * 0.3, i, top - r));
                        }
                    }
                    rect(cx - 1, top - (rh >> 1) - 1, 3, 3, LIT[1]); S.lit.push([cx - 1, top - (rh >> 1) - 1, 3, 3]);
                } else {
                    for (let r = 0; r <= rh; r++) {
                        const ins = R(r * 0.55), x0 = x - 2 + ins, x1 = x + w + 2 - ins;
                        for (let i = x0; i < x1; i++) {
                            const joint = (i + ((r >> 1) & 1) * 2) % 4 === 0;
                            put(i, top - r, r === rh ? ROOF[ROOF.length - 1] : step(ROOF, 0.36 + r / rh * 0.3 + (hash(i >> 1, r >> 1, x) - 0.5) * 0.3 - (joint ? 0.18 : 0) - (r % 2 ? 0 : 0.1)));
                        }
                    }
                }
                shade(x, top + 1, w, 1, hex('140c20'), 0.4);
                if (o.chim) {
                    const cx = x + o.chim, cy = top - rh - 4;
                    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) put(cx + i, cy + j, step(STONE, 0.2 + ((i + j * 2) % 4 === 0 ? 0 : 0.35) + i * 0.08));
                    rect(cx - 1, cy, 6, 1, STONE[3]); S.smoke.push([cx + 2, cy - 1]);
                }
            };
            const PLASTER = pal('5c4a60 746070 8a7478 a48a80 c2a688 dcc49c'), PLASTER2 = pal('4c4660 625a72 7a7082 948a8e b0a496 cabea6');
            const RED = pal('4e2030 6e2a34 8e3838 ae4a3c cc6446 e89060'), SLATE = pal('222a4c 2c3862 3a4a7c 4c6094 667cac 90a4cc'), THATCH = pal('4e3a28 6a4f2e 866636 a28042 bc9c52 dcc070');
            house(4, 81, 46, 34, { wall: PLASTER, roof: RED, roofH: 17, door: 1, chim: 10 });
            house(56, 80, 30, 22, { wall: PLASTER2, roof: THATCH, roofH: 14, door: 0, gable: true });
            house(112, 81, 48, 36, { wall: PLASTER, roof: SLATE, roofH: 18, door: 1, chim: 34 });
            house(238, 80, 34, 24, { wall: PLASTER2, roof: RED, roofH: 14, door: 0, gable: true, chim: 2 });
            house(276, 81, 46, 36, { wall: PLASTER, roof: THATCH, roofH: 17, door: 2, chim: 10 });
            house(326, 80, 30, 22, { wall: PLASTER2, roof: SLATE, roofH: 12, door: 1 });

            // Torre de la iglesia
            const tx = 88, tb = 80;
            for (let j = 24; j < tb; j++) for (let i = 0; i < 16; i++) {
                const k = i + ((j >> 2) & 1) * 3;
                put(tx + i, j, j % 4 === 0 || k % 6 === 0 ? STONE[0] : step(STONE, 0.25 + hash((k / 6) | 0, j >> 2, 31) * 0.5 + (i < 2 ? 0.2 : 0)));
            }
            for (let r = 0; r < 18; r++) rect(tx - 1 + (r >> 1), 24 - r, 18 - (r >> 1) * 2, 1, step(SLATE, 0.3 + (r & 1) * 0.2 + (r > 15 ? 0.4 : 0)));
            rect(tx + 7, 2, 2, 5, STONE[3]); rect(tx + 6, 3, 4, 1, STONE[3]);
            rect(tx + 5, 30, 6, 8, hex('120e22')); rect(tx + 6, 29, 4, 1, hex('120e22')); rect(tx + 7, 33, 2, 3, hex('e0b040'));
            ellipse(tx + 8, 48, 3, 3, LIT[1]); put(tx + 8, 48, beam); put(tx + 8, 47, beam); put(tx + 9, 48, beam); S.lit.push([tx + 6, 46, 5, 5]); S.glows.push([tx + 8, 48]);
            rect(tx + 5, 68, 6, 12, beam); for (let j = 0; j < 11; j++) for (let i = 0; i < 4; i++) put(tx + 6 + i, 69 + j, step(WOOD, 0.3 + (i & 1) * 0.25));

            // Pozo, faroles, barriles, valla y arbustos
            const wx = 192, wb = 90;
            for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) put(wx + i, wb - 6 + j, j === 0 ? STONE[3] : (i + (j & 1) * 2) % 4 === 0 ? STONE[0] : step(STONE, 0.3 + hash(i >> 2, j, 41) * 0.5));
            rect(wx, wb - 17, 1, 11, WOOD[1]); rect(wx + 12, wb - 17, 1, 11, WOOD[1]);
            for (let r = 0; r < 5; r++) rect(wx - 2 + r, wb - 18 - r, 17 - r * 2, 1, step(RED, 0.3 + r * 0.14));
            rect(wx + 6, wb - 17, 1, 6, hex('8a7a70')); rect(wx + 5, wb - 11, 3, 3, WOOD[3]);
            const lamp = (x, base) => {
                rect(x, base - 19, 1, 19, hex('1c1824')); rect(x - 1, base - 1, 3, 1, hex('1c1824')); rect(x - 2, base - 24, 5, 1, hex('1c1824'));
                rect(x - 1, base - 23, 3, 4, LIT[2]); put(x, base - 22, LIT[3]); rect(x - 1, base - 19, 3, 1, hex('1c1824'));
                S.lamps.push([x, base - 21]);
            };
            lamp(168, 86); lamp(230, 86); lamp(20, 112); lamp(384, 112);
            const barrel = (x, base) => {
                for (let j = 0; j < 10; j++) for (let i = 0; i < 8; i++) put(x + i, base - 10 + j, j === 2 || j === 7 ? hex('3a3a4a') : step(WOOD, 0.75 - Math.abs(i - 3) * 0.16 + (i & 1) * 0.08));
                shade(x - 1, base, 10, 1, hex('0a0814'), 0.4);
            };
            barrel(366, 90); barrel(375, 92);
            for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) put(386 + i, 84 + j, i === 0 || j === 0 || i === 8 || j === 8 || i === j || i === 8 - j ? WOOD[1] : WOOD[3]);
            const fence = (x0, x1, base) => {
                rect(x0, base - 8, x1 - x0, 1, WOOD[3]); rect(x0, base - 4, x1 - x0, 1, WOOD[2]);
                for (let x = x0; x < x1; x += 8) { rect(x, base - 11, 2, 11, WOOD[2]); put(x, base - 11, WOOD[4]); rect(x, base - 12, 1, 1, WOOD[3]); }
            };
            fence(0, 52, 124); fence(330, 400, 126);
            const BUSH = pal('142c2c 1c3e30 285436 3a7040 58903f');
            foliage(8, 134, 16, 9, BUSH, 61, 1); foliage(40, 140, 12, 7, BUSH, 62, 1); foliage(392, 136, 16, 10, BUSH, 63, -1); foliage(352, 142, 11, 6, BUSH, 64, -1);
            foliage(222, 82, 7, 4, BUSH, 65, -1); foliage(176, 83, 6, 3, BUSH, 66, 1);
            for (const l of S.lamps) { glow(l[0], l[1], 18, warm, 0.5); glow(l[0], l[1] + 22, 16, warm, 0.35, 4); }
            for (const w of S.glows) glow(w[0], w[1], 8, warm, 0.35);
        },
        anim(g, t, S) {
            twinkle(g, t, S);
            birds(g, t, 5, 3, 18, '#2a1b40');
            // Aspas del molino
            g.strokeStyle = '#4a3530'; g.lineWidth = 1; g.beginPath();
            for (let k = 0; k < 4; k++) { const a = tick(t, 12) * 0.7 + k * PI / 2; g.moveTo(S.mill[0] + 0.5, S.mill[1] + 0.5); g.lineTo(S.mill[0] + 0.5 + Math.cos(a) * 13, S.mill[1] + 0.5 + Math.sin(a) * 13); }
            g.stroke();
            for (const s of S.smoke) smoke(g, t, s[0], s[1]);
            S.lit.forEach((w, i) => fill(g, w[0], w[1], w[2], w[3], '#fff2b0', 0.1 + 0.1 * Math.sin(tick(t, 8) * 5 + i * 2.3)));
            S.lamps.forEach((l, i) => { halo(g, l[0], l[1], 12, '#ffc060', t, i * 1.7); fill(g, l[0], l[1] - 1, 1, 2, '#ffffff', 0.5 + 0.5 * Math.sin(tick(t, 10) * 11 + i)); });
            fireflies(g, t, 12, 5, 0, 108, BW, 56, '#f8f08a');
        }
    };

    // ═════════════════════════════ BOSQUE ═════════════════════════════════════
    SCENES.forest = {
        paint(S) {
            const HAZE = pal('3c7c6c 4c9074 62a47e 80b888 a2cc94 c6e0a2 e4f0b4');
            const GRASS = pal('14302a 1b4230 26563a 35703e 4d8a40 70a648 98c25a'), DIRT = pal('33281f 453526 5a4630 725a3c 8c7250 a68c64');
            const BARK = pal('1c1618 2a1e1c 3c2a22 52382a 6b4a34 86603f'), MOSS = pal('24442c 346034 4c8040 6ca04c');
            const LEAF = pal('0c2420 12322a 1a4430 245a36 34743c 4c9044 6eae4e 98cc60');
            const shaft = hex('fffac8');

            // Claro luminoso al fondo
            for (let y = 0; y < HZ + 6; y++) for (let x = 0; x < BW; x++)
                put(x, y, ramp(HAZE, 1 - Math.hypot((x - 214) / 250, (y - 18) / 90) + (fbm(x / 30, y / 14, 3, 2) - 0.5) * 0.25, x, y));
            // Troncos lejanos y su follaje
            for (let x = 3; x < BW; x += 5 + ((hash(x, 0, 71) * 9) | 0)) {
                const w = 1 + ((hash(x, 1, 71) * 3) | 0), c = hex(hash(x, 2, 71) > 0.5 ? '5a9c80' : '4c8c76');
                rect(x, 0, w, HZ + 4, c);
                if (hash(x, 3, 71) > 0.5) line(x, 20 + hash(x, 4, 71) * 30, x + (hash(x, 5, 71) > 0.5 ? 6 : -6), 12 + hash(x, 4, 71) * 30, c);
            }
            for (let y = 0; y < 50; y++) for (let x = 0; x < BW; x++) { const n = fbm(x / 18, y / 9, 72, 3); if (n > 0.47 + y / 95) put(x, y, hex(n > 0.56 + y / 95 ? '4a9070' : '62a67c')); }
            // Rayos de luz entre los árboles
            for (const s of [[150, 22], [236, 30], [312, 18], [86, 14]]) {
                for (let y = 0; y < 128; y++) for (let i = 0; i < s[1]; i++) {
                    const e = Math.sin(PI * (i + 0.5) / s[1]), a = 0.3 * e * (1 - y / 140) * (0.6 + vnoise(i / 3 + s[0], y / 40, 73) * 0.8), x = R(s[0] + i - y * 0.5);
                    tint(x, y, shaft, Math.floor(a * 6 + bayer(x, y)) / 6);
                }
            }
            // Troncos medios
            const MID = pal('24504a 2e6054 3a7260 4a866c');
            for (let x = 14; x < BW; x += 20 + ((hash(x, 0, 74) * 22) | 0)) {
                const w = 4 + ((hash(x, 1, 74) * 4) | 0);
                for (let y = 0; y < HZ + 6; y++) for (let i = 0; i < w; i++) put(x + i, y, step(MID, 0.7 - i / w * 0.6 + (vnoise(i, y / 7, x) - 0.5) * 0.4));
                rect(x - 1, HZ + 4, w + 2, 2, MID[0]);
            }
            for (let y = 0; y < 44; y++) for (let x = 0; x < BW; x++) { const n = fbm(x / 22, y / 10, 75, 3); if (n > 0.5 + y / 80) put(x, y, step(pal('2a6450 347858 448e5e 5aa466'), (n - 0.5 - y / 80) * 7 + vnoise(x / 3, y / 3, 76) * 0.4)); }

            // Suelo del bosque con sendero
            const pathY = x => 97 + Math.sin(x / 70 + 1) * 3;
            const onPath = (x, y) => Math.abs(y - pathY(x)) < 13 + (vnoise(x / 11, y / 5, 77) - 0.5) * 7;
            for (let y = HZ + 4; y < BH; y++) for (let x = 0; x < BW; x++) {
                if (onPath(x, y)) { const h = hash(x, y, 78); put(x, y, ramp(DIRT, gnoise(x, y, 15, 79) * 0.75 + 0.1 + (h > 0.985 ? 0.3 : h < 0.03 ? -0.25 : 0), x, y)); }
                else put(x, y, ramp(GRASS, gnoise(x, y, 30, 80) * 0.8 + (onPath(x, y - 1) ? -0.2 : 0) - clamp((y - 140) / 160, 0, 0.35), x, y));
            }
            for (const s of [[108, 96, 34], [196, 104, 40], [290, 92, 30], [50, 90, 22]]) glow(s[0], s[1], s[2], shaft, 0.3, s[2] / 4);
            // Arbustos en la linde
            const BUSH = LEAF.slice(1, 7);
            for (let x = -4; x < BW; x += 15 + ((hash(x, 0, 81) * 10) | 0)) foliage(x, HZ + 2 - hash(x, 1, 81) * 3, 9 + hash(x, 2, 81) * 6, 5 + hash(x, 3, 81) * 3, BUSH, x, 1);

            // Árboles cercanos: corteza, raíces, musgo y setas de repisa
            const trunk = (x, w, base, seed) => {
                for (let y = 0; y <= base; y++) {
                    const flare = y > base - 9 ? R(Math.pow((y - (base - 9)) / 9, 2) * w * 0.45) : 0, sway = R(Math.sin(y / 30 + seed) * 1.5);
                    for (let i = -flare; i < w + flare; i++) {
                        const u = i / w, X = x + i + sway;
                        let v = 0.78 - Math.abs(u - 0.32) * 1.05 + (vnoise(i / 1.6 + seed, y / 9, seed) - 0.5) * 0.5;
                        if (vnoise(i / 5 + seed, y / 5, seed + 1) > 0.8) v -= 0.25;
                        const mossy = vnoise(X / 7, y / 9, seed + 2) + (y - base + 30) / 60 + (u < 0.4 ? 0.15 : -0.1);
                        put(X, y, mossy > 0.95 ? step(MOSS, v + 0.1) : step(BARK, v));
                    }
                }
                for (let k = 0; k < 2; k++) { const fy = 40 + k * 17 + ((hash(k, 0, seed) * 6) | 0), fx = x + w - 1; rect(fx, fy, 4, 1, hex('e8c890')); rect(fx, fy + 1, 3, 1, hex('a87a50')); }
            };
            trunk(2, 22, HZ + 10, 82); trunk(122, 15, HZ + 6, 83); trunk(238, 17, HZ + 7, 84); trunk(370, 24, HZ + 11, 85);

            // Dosel y lianas
            for (let y = 0; y < 62; y++) for (let x = 0; x < BW; x++) {
                const n = fbm(x / 26, y / 12, 86, 4) + Math.pow(Math.abs(x - 200) / 200, 2) * 0.2, th = 0.34 + y / 76;
                if (n > th) put(x, y, step(LEAF, 0.16 + (n - th) * 2.4 + (vnoise(x / 3.1, y / 2.6, 87) - 0.5) * 0.75 - y / 150));
            }
            for (let x = 30; x < BW; x += 26 + ((hash(x, 0, 88) * 30) | 0)) {
                const len = 12 + ((hash(x, 1, 88) * 26) | 0);
                for (let k = 0; k < len; k++) { const vx = x + R(Math.sin(k / 6 + x) * 1.5); put(vx, 14 + k, LEAF[2]); if (k % 4 === 1) put(vx + (k & 4 ? 1 : -1), 14 + k, LEAF[5]); }
            }

            // Detalle del suelo: hojas caídas, hierba, flores, setas, rocas y un tronco caído
            for (let i = 0; i < 520; i++) {
                const x = (hash(i, 1, 89) * BW) | 0, y = (HZ + 6 + Math.pow(hash(i, 2, 89), 0.7) * (BH - HZ - 8)) | 0, s = 2 + ((y - HZ) / 32) | 0;
                if (i % 7 === 0) { put(x, y, hex(i & 1 ? 'd88a30' : 'e8c040')); if (s > 3) put(x + 1, y, hex('b8642a')); }
                else if (onPath(x, y) || onPath(x, y - 2)) continue;
                else if (i % 9 === 0) flower(x, y, s > 3, [hex('f4f0ff'), hex('f090c0'), hex('ffe060')][i % 3], GRASS[3], hex('ffe890'));
                else tuft(x, y, s, GRASS[4 + (i % 3)], GRASS[3]);
            }
            const ROCK = pal('232a30 34403f 4a5a52 66786a 8a9c84');
            rock(174, 86, 9, 6, ROCK, 90); rock(330, 116, 14, 9, ROCK, 91); rock(72, 124, 10, 6, ROCK, 92); rock(262, 84, 6, 4, ROCK, 93);
            foliage(330, 108, 8, 2, MOSS, 94, 1); foliage(174, 81, 5, 1, MOSS, 95, 1);
            for (let j = 0; j < 9; j++) for (let i = 0; i < 62; i++) put(286 + i, 131 + j + R(i * 0.06), step(BARK, 0.85 - j / 9 * 0.8 + (vnoise(i / 6, j / 1.5, 96) - 0.5) * 0.4));
            ellipse(286, 136, 3, 4, BARK[4]); ellipse(286, 136, 1, 2, BARK[2]); foliage(318, 131, 12, 2, MOSS, 97, 1);
            const shroom = (x, y, big) => { rect(x, y - (big ? 3 : 1), 1, big ? 3 : 1, hex('f0e8d8')); rect(x - (big ? 2 : 1), y - (big ? 5 : 2), big ? 5 : 3, big ? 2 : 1, hex('d83a38')); if (big) { rect(x - 1, y - 6, 3, 1, hex('e85a4a')); put(x - 1, y - 5, hex('ffffff')); put(x + 1, y - 4, hex('ffffff')); } else put(x, y - 2, hex('ffffff')); };
            shroom(26, 88, false); shroom(30, 89, false); shroom(144, 84, false); shroom(354, 130, true); shroom(362, 133, true); shroom(56, 138, true); shroom(258, 86, false);
            // Matas oscuras en primer término
            const DARKLEAF = LEAF.slice(0, 5);
            foliage(10, 158, 26, 13, DARKLEAF, 98, 1); foliage(46, 168, 18, 9, DARKLEAF, 99, 1); foliage(392, 156, 26, 14, DARKLEAF, 100, -1); foliage(350, 168, 18, 8, DARKLEAF, 101, -1);
        },
        anim(g, t, S) {
            // Hojas que caen balanceándose
            for (let i = 0; i < 16; i++) {
                const fall = (t * (7 + hash(i, 1, 6) * 6) + hash(i, 2, 6) * 190) % 190;
                const x = (hash(i, 3, 6) * BW + Math.sin(t * 1.3 + i) * 9 + fall * 0.25) % BW, flip = Math.sin(t * 4 + i) > 0;
                fill(g, x, fall, flip ? 2 : 1, flip ? 1 : 2, ['#e8c040', '#d88a30', '#98cc60'][i % 3]);
            }
            motes(g, t, 34, 7, 40, 10, 320, 110, '#fffbd0', 1.5, -2);
            // Mariposas
            for (let i = 0; i < 3; i++) {
                const x = 90 + i * 110 + Math.sin(t * 0.5 + i * 2) * 40 + Math.sin(t * 1.7 + i) * 8, y = 112 + i * 9 + Math.cos(t * 0.8 + i) * 12;
                const open = Math.sin(tick(t, 12) * 16 + i) > 0, c = ['#ffd860', '#f4f0ff', '#f090c0'][i];
                fill(g, x, y, 1, 1, '#2a1e1c'); fill(g, x - (open ? 2 : 1), y - 1, open ? 2 : 1, 2, c); fill(g, x + 1, y - 1, open ? 2 : 1, 2, c);
            }
            fireflies(g, t, 8, 8, 0, 120, BW, 44, '#d8ff90');
        }
    };

    // ═════════════════════════════ CUEVA DE CRISTALES ═════════════════════════
    SCENES.cave = {
        paint(S) {
            const WALL = pal('0c0e20 141830 1e2444 2a3258 384470 4a5a88 6074a0'), FLOOR = pal('12142a 1c2038 282e4a 384060 4c5878 64749a 8494b4');
            const DARK = pal('06070f 0b0d1a 12162a 1c2238 2a3350'), WATER = pal('06101e 0a1e32 0e3048 145068 1e7890 3aa4bc');
            const CY = pal('0c3050 145c90 2094cc 54c8ee b4f2ff ffffff'), MG = pal('3a1458 6c2896 aa50d0 dc94f4 f8dcff ffffff');
            const cyan = hex('48c8f0'), magenta = hex('c060e8');

            // Pared del fondo con estratos
            for (let y = 0; y < HZ + 4; y++) for (let x = 0; x < BW; x++) {
                const warp = fbm(x / 60, y / 30, 101, 2) * 30;
                const vein = Math.abs(fbm((x + warp) / 44, y / 26, 118, 3) - 0.5) < 0.007;   // vetas de mineral luminoso
                const c = ramp(WALL, 0.55 + (fbm((x + warp) / 34, (y + warp * 0.4) / 9, 102, 4) - 0.5) * 1.7 - Math.pow(Math.abs(x - 200) / 300, 2) - (HZ - y) / 300, x, y);
                put(x, y, vein ? mix(c, cyan, 0.7) : c);
            }
            // Galería que se adentra, con luz lejana
            for (let y = 26; y < HZ + 4; y++) for (let x = 210; x < 310; x++) {
                const d = Math.hypot((x - 260) / 40, (y - 62) / 34) + (vnoise(x / 6, y / 6, 103) - 0.5) * 0.25;
                if (d < 1) put(x, y, ramp(pal('0a1428 102038 183450 24506e 38708c 5894a8'), 1 - d * 1.05 + (y - 50) / 90, x, y));
                else if (d < 1.12) put(x, y, WALL[5]);
            }
            for (const s of [[236, 8], [250, 14], [268, 10], [282, 6], [262, 5]]) for (let k = 0; k < s[1]; k++) rect(s[0] - ((s[1] - k) >> 2), HZ + 2 - k, 1 + ((s[1] - k) >> 1), 1, hex('12203a'));

            // Suelo de roca
            for (let y = HZ + 4; y < BH; y++) for (let x = 0; x < BW; x++) {
                let v = gnoise(x, y, 22, 104) * 0.8 + 0.14;
                const crack = Math.abs(fbm(gX(x, y) / 30, gZ(y) / 30, 105, 2) - 0.5), h = hash(x, y, 106);
                if (crack < 0.008 && gd(y) > 6) v -= 0.3;
                if (h > 0.99) v += 0.25; else if (h < 0.015) v -= 0.2;
                put(x, y, ramp(FLOOR, v - clamp((y - 140) / 170, 0, 0.3) - Math.pow(Math.abs(x - 200) / 300, 2), x, y));
            }
            // Charcas
            S.pools = [[318, 140, 78, 18], [58, 130, 34, 7]];
            for (const p of S.pools) for (let y = p[1] - p[3] - 3; y <= p[1] + p[3] + 3; y++) for (let x = p[0] - p[2] - 4; x <= p[0] + p[2] + 4; x++) {
                const d = Math.hypot((x - p[0]) / p[2], (y - p[1]) / p[3]) + (vnoise(x / 7, y / 3, 107) - 0.5) * 0.3;
                if (d < 1) put(x, y, ramp(WATER, 0.18 + vnoise(x / 10, y * 1.2, 108) * 0.45 + (1 - d) * 0.15 + (d > 0.9 ? 0.25 : 0), x, y));
                else if (d < 1.07) put(x, y, y < p[1] ? FLOOR[1] : FLOOR[6]);
            }

            // Techo, estalactitas y paredes laterales
            const ceil = x => 12 + fbm(x / 34, 0.2, 109, 3) * 20 + Math.pow(Math.abs(x - 200) / 200, 2) * 22;
            for (let x = 0; x < BW; x++) { const c = R(ceil(x)); for (let y = 0; y < c; y++) put(x, y, step(DARK, 0.15 + (vnoise(x / 5, y / 4, 110) - 0.5) * 0.5 + (c - y < 3 ? 0.45 : 0) + y / 90)); }
            S.drips = [];
            for (let x = 8; x < BW; x += 5 + ((hash(x, 0, 111) * 13) | 0)) {
                const len = 6 + ((hash(x, 1, 111) * hash(x, 2, 111) * 42) | 0), w = 3 + ((len / 5) | 0), top = R(ceil(x)) - 2;
                for (let k = 0; k < len; k++) { const ww = Math.max(1, R(w * Math.pow(1 - k / len, 1.3))); for (let i = 0; i < ww; i++) put(x - (ww >> 1) + i, top + k, i < ww / 3 ? FLOOR[4] : i >= ww * 0.66 ? DARK[1] : FLOOR[2]); }
                put(x, top + len, hex('9ce4ff'));
                if (len > 18 && S.drips.length < 5) S.drips.push([x, top + len]);
            }
            for (let y = 0; y < 180; y++) {
                const l = R(16 + fbm(y / 26, 0.4, 112, 3) * 26 - y * 0.02), r = R(BW - 18 - fbm(y / 24, 0.6, 113, 3) * 26);
                for (let x = 0; x < l; x++) put(x, y, step(DARK, 0.2 + (vnoise((x + y) / 6, (x - y) / 8, 114) - 0.5) * 0.7 + (l - x < 2 ? 0.4 : 0)));
                for (let x = r; x < BW; x++) put(x, y, step(DARK, 0.2 + (vnoise((x + y) / 6, (x - y) / 8, 115) - 0.5) * 0.7 + (x - r < 2 ? 0.3 : 0)));
            }
            // Estalagmitas
            const mite = (x, base, h, w) => { for (let k = 0; k < h; k++) { const ww = Math.max(1, R(w * Math.pow(1 - k / h, 1.4))); for (let i = 0; i < ww; i++) put(x - (ww >> 1) + i, base - k, step(FLOOR, 0.1 + (i < ww / 3 ? 0.5 : i > ww * 0.66 ? 0 : 0.25) + k / h * 0.15)); } };
            for (const m of [[70, 81, 16, 7], [118, 80, 9, 5], [206, 81, 12, 5], [330, 82, 18, 8], [164, 80, 7, 4], [222, 80, 6, 3], [46, 150, 44, 16], [366, 160, 50, 18], [20, 168, 32, 13], [168, 116, 12, 6], [276, 114, 9, 5]]) mite(m[0], m[1], m[2], m[3]);
            for (const r of [[200, 100, 11, 6], [150, 126, 9, 5], [236, 96, 6, 4], [112, 92, 7, 4], [338, 104, 10, 6], [30, 108, 9, 6]]) rock(r[0], r[1], r[2], r[3], FLOOR.slice(1), r[0]);

            // Cristales: esquirlas facetadas en abanico
            const shard = (bx, by, len, ang, w, P) => {
                for (let k = 0; k < len; k += 0.5) {
                    const ww = w * (k < len * 0.7 ? 0.6 + 0.4 * k / (len * 0.7) : (len - k) / (len * 0.3)), cx = bx + Math.sin(ang) * k, cy = by - Math.cos(ang) * k;
                    for (let i = -Math.ceil(ww); i <= Math.ceil(ww); i++) if (Math.abs(i) <= ww) put(cx + i, cy, i < -ww * 0.3 ? P[3] : i > ww * 0.35 ? P[1] : P[2]);
                    if (ww >= 1) put(cx - ww * 0.3, cy, P[4]);
                }
                put(bx + Math.sin(ang) * len, by - Math.cos(ang) * len, P[5]);
                S.sparks.push([R(bx + Math.sin(ang) * len * 0.8), R(by - Math.cos(ang) * len * 0.8)]);
            };
            const cluster = (x, y, s, P, c) => {
                glow(x, y - s * 0.5, s * 2.6, c, 0.42);
                glow(x, y + 2, s * 2.4, c, 0.3, s * 0.5);
                for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.4 + (hash(k, x, 116) - 0.5) * 0.2; shard(x + (k - 2) * s * 0.22, y, s * (0.6 + hash(k, y, 117) * 0.6) * (1 - Math.abs(a) * 0.3), a, Math.max(1.5, s * 0.2), P); }
                rock(x, y + 1, s * 0.7, s * 0.22, FLOOR.slice(0, 5), x + y);
            };
            cluster(34, 86, 13, CY, cyan); cluster(148, 80, 9, CY, cyan); cluster(354, 84, 15, CY, cyan); cluster(196, 79, 6, MG, magenta);
            cluster(246, 122, 11, CY, cyan); cluster(96, 152, 22, CY, cyan); cluster(384, 124, 12, MG, magenta); cluster(12, 120, 10, MG, magenta);
            // Setas luminosas
            for (const m of [[128, 112], [134, 114], [224, 88], [300, 100], [306, 102], [180, 138], [60, 100]]) { glow(m[0], m[1], 6, hex('70f0b0'), 0.4); put(m[0], m[1], hex('e8fff0')); rect(m[0] - 1, m[1] - 1, 3, 1, hex('70f0b0')); }
        },
        anim(g, t, S) {
            // Brillos del agua
            S.pools.forEach((p, k) => {
                for (let i = 0; i < p[2] / 3; i++) {
                    const y = p[1] - p[3] + 2 + ((hash(i, 1, 9 + k) * (p[3] * 2 - 3)) | 0), half = p[2] * Math.sqrt(Math.max(0, 1 - Math.pow((y - p[1]) / p[3], 2))) - 6;
                    if (half < 4) continue;
                    const x = p[0] + Math.sin(tick(t, 6) * 0.5 + i * 2.4) * half;
                    fill(g, x, y, 3 + (i % 3), 1, '#7ad8ec', 0.25 + 0.3 * Math.sin(t * 1.5 + i));
                }
            });
            // Gotas que caen de las estalactitas
            S.drips.forEach((d, i) => {
                const ph = (t * 0.55 + i * 0.37) % 1, floorY = 110 + (i * 13) % 40;
                if (ph < 0.55) fill(g, d[0], d[1] + (ph / 0.55) * (ph / 0.55) * (floorY - d[1]), 1, 2, '#9ce4ff');
                else ripple(g, (ph - 0.55) * 3.2, d[0], floorY, 99, 0, '#9ce4ff');
            });
            S.sparks.forEach((s, i) => {
                const b = Math.sin(t * (1.4 + (i % 5) * 0.4) + i * 1.9);
                if (b > 0.8) { fill(g, s[0], s[1], 1, 1, '#ffffff'); fill(g, s[0] - 1, s[1], 3, 1, '#ffffff', 0.5); fill(g, s[0], s[1] - 1, 1, 3, '#ffffff', 0.5); }
            });
            motes(g, t, 26, 10, 30, 20, 340, 130, '#a8e8ff', 1, -1.2);
            // Murciélagos de paso
            for (let i = 0; i < 2; i++) {
                const x = ((t * (38 + i * 14) + i * 300) % 900) - 40, y = 40 + i * 12 + Math.sin(t * 3 + i) * 6, up = Math.sin(tick(t, 12) * 18 + i) > 0;
                fill(g, x, y, 2, 1, '#04050c'); fill(g, x - 2, y + (up ? -1 : 1), 2, 1, '#04050c'); fill(g, x + 2, y + (up ? -1 : 1), 2, 1, '#04050c');
            }
        }
    };

    // ═════════════════════════════ RUINAS AL OCASO ════════════════════════════
    SCENES.ruins = {
        paint(S) {
            const STONE = pal('2a1f36 3a2b44 4e3a50 6a4e5e 8c6c6a b08c72 e0bc88 fff0b8');
            const TILE = pal('443440 58444c 705a56 8c7460 aa9070 c8ae80'), SAND = pal('8e6850 a88058 c49a66 dcb87a f0d494');
            const IVY = pal('20402c 2e5a36 448040 62a04c'), gold = hex('ffd080'), dusk = hex('2a1836');
            const SUNX = 300;

            sky(pal('2c2a5a 463672 6e4684 a05a86 d0747a f09a6c fbc070 fde49a fff4c8'), 0, HZ + 3, 1.15);
            stars(S, 26, 121, 22, hex('fff2e0'));
            glow(SUNX, 60, 90, hex('fff0b0'), 0.55);
            ellipse(SUNX, 58, 14, 14, hex('fffbe4'));
            clouds(2, 46, 122, 0.52, pal('5a3a6e 8a4a78 c8627a f58e6c ffc27a ffe8a8'), true);
            // Mesetas lejanas y dunas
            for (let x = 0; x < BW; x++) {
                const top = R(70 - Math.round(fbm(x / 70, 0.1, 123, 2) * 5) / 5 * 30 + vnoise(x / 3, 0, 124) * 1.5);
                for (let y = top; y < HZ + 3; y++) put(x, y, ramp(pal('7c5282 946286 ac7488 c48c88'), 0.75 - (y - top) / 26 + (vnoise(x / 2, y / 5, 125) - 0.5) * 0.4, x, y));
            }
            haze(50, HZ + 3, hex('fbc070'), 0.45);
            hills(126, 77, 9, 50, pal('5e3a58 74485a 925c5a b47a5e'), HZ + 4);

            // Plaza de losas con arena acumulada
            for (let y = HZ + 3; y < BH; y++) for (let x = 0; x < BW; x++) {
                const d = gd(y), X = gX(x, y), Z = gZ(y), ts = 30, tx = Math.floor(X / ts), tz = Math.floor(Z / ts), fx = X / ts - tx, fz = Z / ts - tz;
                const sandy = fbm(X / 46, Z / 46, 127, 3) + (d < 8 ? 0.1 : 0);
                if (sandy > 0.61) { put(x, y, ramp(SAND, gnoise(x, y, 18, 128) * 0.8 + (sandy - 0.61) * 2 + Math.sin(Z / 5 + fbm(X / 20, Z / 20, 129, 2) * 6) * 0.07, x, y)); continue; }
                const gw = 40 / d / ts, gz = 3200 / (d * d) / ts, grout = gw < 0.4 && (fx < gw || fz < gz * 0.8);
                const crack = hash(tx, tz, 130) > 0.8 && Math.abs(fx - 0.3 - fz * 0.4 - vnoise(fz * 5, tx, 130) * 0.25) < gw * 0.7 && gw < 0.2;   // losa partida
                let v = 0.35 + hash(tx, tz, 131) * 0.45 + (gnoise(x, y, 10, 132) - 0.5) * 0.4;
                if (!grout && gw < 0.4 && (fx < gw * 2 || fz < gz * 1.8)) v += 0.18;
                put(x, y, grout || crack ? TILE[0] : ramp(TILE, v - clamp((y - 140) / 200, 0, 0.25), x, y));
            }
            glow(SUNX, 84, 110, gold, 0.5, 16);

            // Escalinata del templo
            for (let k = 0; k < 3; k++) { rect(36 - k * 4, 73 + k * 2, 330 + k * 8, 2, STONE[3 - k]); rect(36 - k * 4, 73 + k * 2, 330 + k * 8, 1, STONE[6]); }
            // Sombras largas: el sol queda detrás de las columnas
            const shadow = (cx, w) => { for (let y = 79; y < 170; y++) { const k = (y - 79) / 26, xc = cx + (cx - SUNX) * k * 0.55, hw = w / 2 + k * 3; for (let x = R(xc - hw); x <= xc + hw; x++) tint(x, y, dusk, 0.3 - k * 0.09); } };
            const column = (cx, h, broken) => {
                const top = 73 - h;
                shadow(cx, 9);
                for (let y = top; y < 73; y++) for (let i = -4; i <= 4; i++) {
                    const rim = (cx < SUNX ? i >= 3 : i <= -3), v = 0.26 + ((i + 4) % 2) * 0.1 + (vnoise(cx + i, y / 6, 133) - 0.5) * 0.18 + (rim ? (i === 4 || i === -4 ? 0.6 : 0.35) : 0);
                    if (broken && y < top + 3 + hash(i, cx, 134) * 4) continue;
                    put(cx + i, y, (y - top) % 11 === 10 ? STONE[1] : step(STONE, v));
                }
                rect(cx - 6, 71, 13, 2, STONE[3]); rect(cx - 6, 71, 13, 1, STONE[5]);
                if (!broken) { rect(cx - 6, top - 3, 13, 3, STONE[3]); rect(cx - 5, top, 11, 1, STONE[1]); rect(cx - 6, top - 3, 13, 1, STONE[6]); put(cx + (cx < SUNX ? 6 : -6), top - 2, STONE[7]); }
            };
            const lintel = (x0, x1, y) => {
                for (let j = 0; j < 7; j++) for (let i = x0; i < x1; i++) put(i, y + j, j === 0 ? STONE[6] : j === 3 ? STONE[1] : (j > 3 && (i - x0) % 8 < 3) ? STONE[2] : step(STONE, 0.3 + (vnoise(i / 4, j, 135) - 0.5) * 0.2));
                rect(x0 - 1, y + 7, x1 - x0 + 2, 1, STONE[4]);
            };
            column(58, 46); column(92, 46); column(126, 46); lintel(51, 134, 17);
            for (let r = 0; r < 9; r++) rect(54 + r * 3, 16 - r, 56 - r * 5, 1, r === 8 ? STONE[6] : step(STONE, 0.25 + (r & 1) * 0.08));   // frontón roto
            column(172, 26, true); column(232, 11, true); column(270, 46); column(304, 46); lintel(263, 312, 17); column(340, 32, true);
            // Estatua sin cabeza sobre su pedestal
            rect(196, 62, 16, 11, STONE[2]); rect(195, 61, 18, 1, STONE[6]); rect(195, 72, 18, 1, STONE[4]);
            for (let y = 40; y < 61; y++) for (let i = -4; i <= 4; i++) if (Math.abs(i) <= 2 + (y > 46 ? 1 : 0) + (y > 54 ? 1 : 0)) put(204 + i, y, step(STONE, 0.3 + (i > 2 ? 0.5 : 0) + (vnoise(i, y / 3, 136) - 0.5) * 0.2));
            line(207, 44, 214, 38, STONE[3]); line(214, 38, 214, 30, STONE[6]);   // brazo alzado con lanza rota
            shadow(204, 14);
            // Hiedra
            for (const v of [[92, 30, 40], [270, 34, 36], [126, 50, 20], [340, 44, 26]]) for (let k = 0; k < v[2]; k++) {
                const x = v[0] + R(Math.sin(k / 4 + v[0]) * 4), y = v[1] + k;
                put(x, y, IVY[1]); if (k % 2) { put(x - 1, y, IVY[2 + (k & 2 ? 1 : 0)]); put(x + 1, y + 1, IVY[0]); } if (k % 5 === 0) rect(x - 2, y, 2, 2, IVY[3]);
            }
            // Pebetero encendido
            rect(156, 64, 1, 9, STONE[1]); rect(160, 64, 1, 9, STONE[1]); rect(153, 61, 11, 3, hex('8a5a30')); rect(153, 61, 11, 1, hex('e0a850')); S.fires.push([158, 61]);
            glow(158, 58, 22, hex('ffb050'), 0.5);

            // Escombros: bloques, tambor de columna caído y vasija
            const block = (x, base, w, h, seed) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, base - h + j, j === 0 ? STONE[6] : i === w - 1 && x < SUNX ? STONE[6] : step(STONE, 0.28 + (vnoise(i / 3, j / 3, seed) - 0.5) * 0.25)); shade(x - 3, base, w + 2, 2, dusk, 0.3); };
            block(150, 88, 9, 5, 137); block(224, 92, 12, 7, 138); block(318, 90, 8, 5, 139); block(14, 118, 18, 11, 140); block(246, 126, 15, 9, 141); block(366, 104, 12, 8, 142);
            for (let j = 0; j < 12; j++) for (let i = 0; i < 34; i++) put(104 + i, 120 + j, i % 11 === 10 ? STONE[1] : step(STONE, 0.75 - Math.abs(j - 3) * 0.09 + (i & 1) * 0.06));
            ellipse(104, 125, 4, 6, STONE[5]); ellipse(104, 125, 2, 4, STONE[3]); shade(100, 132, 40, 2, dusk, 0.3);
            for (let j = 0; j < 9; j++) rect(64 - [2, 3, 4, 4, 4, 3, 3, 2, 2][j], 86 + j, [2, 3, 4, 4, 4, 3, 3, 2, 2][j] * 2, 1, step(pal('6a3a30 8a4a34 aa6240 c88454'), 0.2 + j / 14 + (j === 3 ? 0.4 : 0)));
            // Hierba seca entre las losas
            const DRY = pal('4a5a34 64743c 88904a a8a858');
            for (let i = 0; i < 260; i++) { const x = (hash(i, 1, 143) * BW) | 0, y = (HZ + 6 + Math.pow(hash(i, 2, 143), 0.75) * (BH - HZ - 8)) | 0; tuft(x, y, 2 + ((y - HZ) / 40) | 0, DRY[2 + (i & 1)], DRY[1]); }
            // Primer término en contraluz
            for (let x = 352; x < BW; x++) for (let y = 108 + ((hash(x >> 2, 0, 144) * 9) | 0); y < BH; y++) {
                const u = ((x - 352) % 8) / 8;
                put(x, y, x < 354 ? STONE[7] : x < 356 ? STONE[5] : (y - 108) % 26 === 25 ? STONE[0] : step(STONE, 0.12 + u * 0.32 + (vnoise(x / 2, y / 7, 145) - 0.5) * 0.16));
            }
            foliage(372, 112, 14, 4, IVY, 146, -1);
        },
        anim(g, t, S) {
            twinkle(g, t, S);
            birds(g, t, 6, 12, 26, '#3a2444');
            // Destellos del sol
            for (let k = 0; k < 8; k++) { const a = k * PI / 4 + tick(t, 6) * 0.15, r = 18 + 4 * Math.sin(t * 1.3 + k); fill(g, 300 + Math.cos(a) * r, 58 + Math.sin(a) * r, 1, 1, '#fff4c8', 0.6); }
            for (const f of S.fires) { halo(g, f[0], f[1] - 3, 14, '#ffb050', t, 1); flame(g, f[0], f[1], t, 3, 2); embers(g, t, f[0], f[1] - 4, 6, 13); }
            // Arena arrastrada por el viento
            motes(g, t, 40, 14, 0, 70, BW, 100, '#ffe4a8', 16, 1.5);
            motes(g, t, 14, 15, 0, 20, BW, 60, '#fff0c8', 5, -0.6);
        }
    };

    // ═════════════════════════════ DELTA DE NOCHE ═════════════════════════════
    SCENES.delta = {
        paint(S) {
            const WATER = pal('050a18 081224 0c1c34 122c48 1a405c 285c72'), MUD = pal('12121a 1b1a20 262328 342e2c 453c34 584e3e 70664a');
            const GRASS = pal('12221e 1a3426 264a2e 386436 507e40'), WOOD = pal('181216 261c1e 382a26 503c32 6c5642 8a7254');
            const REED = pal('1c3828 2c5230 447a38 64a048'), moon = hex('f4f0d0'), lamp = hex('ffb050');
            const MX = 296;

            sky(pal('060818 0a0e26 101636 18204a 22305e 2e4470 3c5c80'), 0, HZ + 1, 1.1);
            stars(S, 110, 151, 62, hex('e8f0ff'));
            glow(MX, 30, 58, hex('a8c8f0'), 0.5);
            ellipse(MX, 30, 13, 13, moon);
            for (const c of [[-4, -3, 3], [4, 3, 2], [-2, 6, 2], [6, -5, 1], [-7, 3, 1]]) ellipse(MX + c[0], 30 + c[1], c[2], c[2], hex('cfcdb0'));
            for (let y = -13; y <= 13; y++) for (let x = 4; x <= 13; x++) if (x * x + y * y <= 170 && (x - 3) * (x - 3) + y * y > 110) tint(MX + x, 30 + y, hex('8c90a0'), 0.35);
            clouds(10, 56, 152, 0.56, pal('0e1428 18223e 26365a 405a84 7898be'), false);
            // Manglar lejano en dos planos y bruma
            for (const l of [[153, 10, '16203c'], [154, 6, '0a1224']]) for (let x = 0; x < BW; x++) {
                const top = R(HZ - l[1] - fbm(x / 22, 0.3, l[0], 3) * 14 - vnoise(x / 2.5, 0, l[0] + 1) * 3);
                rect(x, top, 1, HZ + 1 - top, hex(l[2]));
            }
            haze(58, HZ + 1, hex('46608a'), 0.45);

            // Agua: laguna al fondo y canal en primer término, con la orilla de barro entre ambas
            const bankTop = x => 84 + fbm(x / 40, 0.2, 155, 3) * 6, bankBot = x => 124 + fbm(x / 50, 0.7, 156, 3) * 12;
            const isMud = (x, y) => y >= bankTop(x) && y <= bankBot(x);
            for (let y = HZ + 1; y < BH; y++) for (let x = 0; x < BW; x++) {
                if (isMud(x, y)) {
                    const edge = y - bankTop(x) < 1.5 ? 0.25 : bankBot(x) - y < 2 ? -0.25 : 0, h = hash(x, y, 157);
                    const grassy = fbm(gX(x, y) / 40, gZ(y) / 40, 158, 3);
                    if (grassy > 0.56) put(x, y, ramp(GRASS, gnoise(x, y, 20, 159) * 0.8 + (grassy - 0.56) * 2, x, y));
                    else put(x, y, ramp(MUD, gnoise(x, y, 24, 160) * 0.75 + 0.08 + edge + (h > 0.985 ? 0.2 : h < 0.02 ? -0.2 : 0), x, y));
                } else {
                    const far = y < 100, streak = vnoise(x / (far ? 14 : 26), y * (far ? 1.6 : 0.7), 161);
                    const spread = (far ? 2 + (y - HZ) * 0.5 : 7 + (y - 120) * 0.1) * (0.5 + vnoise(y / 3, 0, 180) * 1.1);
                    const refl = Math.abs(x - MX + (vnoise(y / 2, 1, 180) - 0.5) * 6) < spread && y % 2 === 0 && hash(x >> 2, y, 180) > 0.3;
                    put(x, y, refl ? mix(WATER[5], moon, far ? 0.75 : 0.5) : ramp(WATER, (far ? 0.5 : 0.3) + (streak - 0.5) * 0.5 - (far ? 0 : (y - 120) / 260), x, y));
                }
            }
            // Charcos que reflejan el cielo
            for (const p of [[150, 100, 12, 2], [230, 108, 9, 2], [76, 112, 10, 2], [336, 98, 8, 1]]) { ellipse(p[0], p[1], p[2], p[3], WATER[3]); rect(p[0] - p[2] + 2, p[1] - p[3], p[2], 1, WATER[5]); }

            // Palafito con farol, pasarela y barca
            for (const sx of [24, 36, 50, 60]) rect(sx, 66, 2, 21, WOOD[1]);
            line(24, 86, 37, 68, WOOD[1]); line(60, 86, 50, 68, WOOD[1]);
            for (let j = 0; j < 18; j++) for (let i = 0; i < 40; i++) put(22 + i, 48 + j, i % 5 === 0 ? WOOD[1] : step(WOOD, 0.35 + (vnoise(i / 2, j / 6, 162) - 0.5) * 0.3 - i / 130));
            rect(20, 66, 46, 2, WOOD[4]); rect(20, 68, 46, 1, WOOD[0]);
            for (let r = 0; r < 13; r++) for (let i = 18 + r; i < 66 - r; i++) put(i, 48 - r, step(pal('2a2420 3a3226 4e4430 66583a 827248'), 0.3 + r / 26 + (hash(i >> 1, r, 163) - 0.5) * 0.4 + (r === 12 ? 0.3 : 0)));
            rect(30, 53, 7, 8, WOOD[0]); rect(31, 54, 5, 6, hex('ffb83c')); rect(33, 54, 1, 6, WOOD[0]); rect(31, 56, 5, 1, WOOD[0]); S.lit.push([31, 54, 5, 6]);
            rect(46, 54, 7, 12, WOOD[0]); rect(47, 55, 5, 11, WOOD[2]);
            rect(68, 50, 1, 6, WOOD[0]); rect(67, 56, 3, 4, hex('ffd070')); S.lamps.push([68, 58]);
            for (let i = 0; i < 52; i++) { rect(66 + i, 72, 1, 2, i % 4 === 0 ? WOOD[1] : WOOD[3 + (i & 1)]); if (i % 12 === 6) rect(66 + i, 74, 2, 12, WOOD[1]); }
            for (let j = 0; j < 5; j++) rect(124 + j, 80 + j, 24 - j * 2, 1, j === 0 ? WOOD[5] : WOOD[3 - (j >> 1)]);
            rect(132, 79, 8, 1, WOOD[2]); line(123, 80, 117, 74, hex('8a7a60'));
            glow(34, 57, 16, lamp, 0.5); glow(68, 58, 22, lamp, 0.6); glow(70, 84, 26, lamp, 0.3, 5);

            // Árboles muertos con musgo colgante
            const tips = [];
            branch(238, 88, PI / 2 + 0.1, 20, 4, WOOD[1], 3, 164, tips);
            for (let k = 0; k < 6; k++) rect(234 + k * 2 - (k > 2 ? 2 : 0), 86 + (k % 3), 2, 3 - (k % 3), WOOD[1]);
            const big = [];
            branch(12, 132, PI / 2 - 0.08, 70, 15, WOOD[0], 4, 165, big); branch(390, 136, PI / 2 + 0.1, 74, 16, WOOD[0], 4, 166, big);
            for (const r of [[12, 132, -1], [12, 132, 1], [390, 136, -1], [390, 136, 1]]) for (let k = 0; k < 24; k++) rect(r[0] + r[2] * (4 + k), 132 - R(Math.sin(k / 24 * PI) * 9) + (k > 16 ? (k - 16) : 0), 2, 3, WOOD[0]);
            for (let y = 60; y < 134; y++) for (let i = -7; i <= 7; i++) { if (get(12 + i, y) === WOOD[0] && vnoise(i / 2, y / 7, 167) > 0.55) put(12 + i, y, WOOD[2]); if (get(390 + i, y) === WOOD[0] && vnoise(i / 2, y / 7, 168) > 0.55) put(390 + i, y, WOOD[2]); }
            const MOSSC = pal('1e3430 2c4a3c 42664a');
            for (const tp of tips.concat(big)) { const len = 3 + ((hash(tp[0], tp[1], 169) * 9) | 0); for (let k = 0; k < len; k++) put(tp[0] + (k > 3 && (k & 2) ? 1 : 0), tp[1] + k, MOSSC[k < 2 ? 2 : k < len - 2 ? 1 : 0]); }

            // Juncos, eneas y nenúfares
            const reeds = (x0, x1, yf, n, seed) => {
                for (let i = 0; i < n; i++) {
                    const x = R(x0 + hash(i, 1, seed) * (x1 - x0)), y = R(yf(x)), h = 5 + ((hash(i, 2, seed) * 9) | 0) + ((y - HZ) / 12) | 0, lean = hash(i, 3, seed) > 0.5 ? 1 : -1;
                    for (let k = 0; k < h; k++) put(x + (k > h * 0.6 ? lean : 0), y - k, REED[k < 2 ? 0 : 1 + ((i + k) % 2)]);
                    if (i % 3 === 0) rect(x + lean, y - h - 2, 1, 3, hex('5a3a24'));
                }
            };
            reeds(0, BW, x => bankTop(x) + 1, 90, 170); reeds(0, BW, x => bankBot(x) + 2, 120, 171); reeds(100, 300, () => 168, 30, 172);
            for (let i = 0; i < 16; i++) {
                const x = 40 + ((hash(i, 1, 173) * 330) | 0), y = 142 + ((hash(i, 2, 173) * 24) | 0);
                if (isMud(x, y - 4)) continue;
                rect(x - 3, y, 7, 2, hex('26604a')); rect(x - 2, y - 1, 5, 1, hex('3a8458')); rect(x - 2, y + 2, 5, 1, hex('1a4838')); put(x + 1, y, WATER[1]);
                if (i % 4 === 0) { put(x - 1, y - 1, hex('f0a0c8')); put(x, y - 2, hex('ffd0e4')); put(x + 1, y - 1, hex('f0a0c8')); put(x, y - 1, hex('ffe890')); }
            }
            const ROCK = pal('12161e 1e242c 2e3840 44524e 5e6e60');
            rock(196, 92, 8, 5, ROCK, 174); rock(312, 126, 11, 6, ROCK, 175); rock(110, 122, 7, 4, ROCK, 176);
            for (let i = 0; i < 180; i++) { const x = (hash(i, 1, 177) * BW) | 0, y = (88 + hash(i, 2, 177) * 40) | 0; if (isMud(x, y) && isMud(x, y + 2)) tuft(x, y, 2 + (y > 106 ? 1 : 0), GRASS[3 + (i & 1)], GRASS[2]); }
            for (const m of [[170, 116], [174, 118], [280, 112], [54, 104], [344, 116]]) { glow(m[0], m[1], 6, hex('60e8c0'), 0.4); put(m[0], m[1], hex('d8fff0')); rect(m[0] - 1, m[1] - 1, 3, 1, hex('60e8c0')); }
            S.bank = [bankTop, bankBot]; S.moonX = MX;
            S.mist = [mistStrip(178, 22, '#5878a0'), mistStrip(179, 30, '#6888a8')];
        },
        anim(g, t, S) {
            twinkle(g, t, S);
            // La luna riela en el agua
            for (let i = 0; i < 26; i++) {
                const far = i < 8, y = far ? HZ + 2 + i : 128 + (i - 8) * 2.4, x = S.moonX + Math.sin(tick(t, 7) * 1.1 + i * 1.7) * (far ? 3 + i * 0.5 : 12);
                if (S.bank[0](x) <= y && S.bank[1](x) >= y) continue;
                fill(g, x - 2, y, 3 + (i % 3), 1, '#f4f0d0', 0.35 + 0.3 * Math.sin(t * 2 + i));
            }
            for (const r of [[120, 150, 7, 0], [250, 160, 9, 3], [330, 146, 11, 6], [180, 80, 8, 2]]) ripple(g, t, r[0], r[1], r[2], r[3], '#6a9ab0');
            S.lit.forEach((w, i) => fill(g, w[0], w[1], w[2], w[3], '#fff2b0', 0.1 + 0.1 * Math.sin(tick(t, 8) * 5 + i)));
            S.lamps.forEach((l, i) => halo(g, l[0], l[1], 13, '#ffb050', t, i));
            drift(g, S.mist[0], 66, t * 3, 0.3);
            drift(g, S.mist[1], 124, -t * 5, 0.22);
            fireflies(g, t, 22, 16, 0, 70, BW, 90, '#d8ff7a');
        }
    };

    // ═════════════════════════════ MAZMORRA ═══════════════════════════════════
    SCENES.dungeon = {
        paint(S) {
            const BRICK = pal('120e18 1a1522 251e30 33293e 44384e 584a60 6e6074 887a8c'), PIL = pal('16121e 241e2e 362e42 4c4258 665a72 84788e a89cae');
            const TILE = pal('14111c 1d1926 29232f 372e3c 483d4a 5c4f5c 746672'), CARPET = pal('300a16 4c1020 6c1828 8e222e b03438');
            const MOSS = pal('16241e 1e3226 2a4430 38583a'), IRON = pal('0e0e14 1c1c26 30303e 4c4c5c 70707e'), GOLD = pal('7a5a20 b08830 e0b848 ffe890');
            const fire = hex('ff9a3c'), black = hex('06040a');
            const TORCH = [[38, 36], [136, 36], [264, 36], [362, 36]];
            const light = (x, y) => { let l = 0; for (const tc of TORCH) { const d = Math.hypot(x - tc[0], (y - tc[1]) * 1.25) / 78; if (d < 1) l += (1 - d) * (1 - d); } return Math.min(1, l); };

            // Muro de sillares
            for (let y = 0; y < HZ + 4; y++) for (let x = 0; x < BW; x++) {
                const row = (y / 8) | 0, k = x + (row & 1) * 8, bx = (k / 16) | 0, L = light(x, y), hb = hash(bx, row, 181);
                let v = 0.12 + hb * 0.22 + L * 0.5 + (vnoise(x / 2, y / 2, 182) - 0.5) * 0.12;
                if (y % 8 === 0 || k % 16 === 0) v += 0.1;
                if (y % 8 === 7 || k % 16 === 15) v = 0.02 + L * 0.1;
                if (hash(bx, row, 183) < 0.05) v *= 0.35;   // sillar hundido
                const damp = fbm(x / 24, y / 14, 184, 3) + (y - 30) / 160;
                let c = damp > 0.7 && y % 8 !== 7 && hash(x, y, 197) > 0.25 ? step(MOSS, v * 1.4 + (damp - 0.7) * 2) : ramp(BRICK, v, x, y);
                put(x, y, mix(c, fire, Math.floor(L * 0.28 * 6 + bayer(x, y)) / 6));
            }
            for (let i = 0; i < 9; i++) { let x = 20 + hash(i, 1, 185) * 360, y = 6 + hash(i, 2, 185) * 30; for (let k = 0; k < 14; k++) { put(x, y, black); y += 1; x += hash(i, k, 186) > 0.5 ? 1 : hash(i, k, 187) > 0.6 ? -1 : 0; } }
            // Bóvedas entre pilares
            for (let x = 0; x < BW; x++) { const seg = ((x - 38 + 400) % 100) / 100, arc = R(16 - Math.sin(seg * PI) * 13 + (x < 38 || x > 362 ? 4 : 0)); for (let y = 0; y < arc; y++) put(x, y, y === arc - 1 ? BRICK[4] : y > arc - 4 ? BRICK[2] : step(BRICK, 0.02 + hash(x >> 3, y >> 2, 188) * 0.12)); }
            // Zócalo
            for (let x = 0; x < BW; x++) for (let y = 67; y < HZ + 4; y++) put(x, y, y === 67 ? BRICK[6] : y === 68 ? BRICK[4] : x % 22 === 0 ? BRICK[0] : step(BRICK, 0.25 + light(x, y) * 0.35 + hash((x / 22) | 0, y > 73 ? 1 : 0, 189) * 0.12));

            // Portón con reja
            const DX = 200;
            for (let y = 22; y < HZ + 3; y++) for (let x = DX - 24; x <= DX + 24; x++) {
                const arch = y < 44 ? Math.hypot(x - DX, y - 44) : Math.abs(x - DX);
                if (arch < 18) { put(x, y, mix(black, hex('7a1418'), clamp((y - 56) / 60, 0, 0.45) * (1 - Math.abs(x - DX) / 24))); if ((x - DX + 18) % 5 === 2 || y === 40 || y === 58) put(x, y, IRON[y % 3 === 0 ? 3 : 2]); }
                else if (arch < 24) { const a = y < 44 ? Math.atan2(y - 44, x - DX) : 0, seg = y < 44 ? Math.floor(a * 6) : Math.floor(y / 7); put(x, y, (y < 44 ? Math.abs(a * 6 - Math.round(a * 6)) < 0.08 : y % 7 === 0) || arch > 23 || arch < 19 ? PIL[1] : step(PIL, 0.3 + hash(seg, 1, 190) * 0.25 + light(x, y) * 0.3)); }
            }
            rect(DX - 3, 18, 7, 6, PIL[5]); rect(DX - 2, 19, 5, 4, PIL[3]); put(DX, 21, hex('c02030'));
            rect(DX - 26, HZ + 1, 53, 2, PIL[5]); rect(DX - 29, HZ + 3, 59, 2, PIL[4]); rect(DX - 29, HZ + 3, 59, 1, PIL[6]);
            S.eyes = [[DX - 7, 64], [DX + 6, 61]];

            // Suelo de losas con alfombra hasta el portón
            for (let y = HZ + 4; y < BH; y++) for (let x = 0; x < BW; x++) {
                const d = gd(y), X = gX(x, y), Z = gZ(y), ts = 30, tx = Math.floor(X / ts), tz = Math.floor(Z / ts), fx = X / ts - tx, fz = Z / ts - tz;
                const gw = 40 / d / ts, gz = 3200 / (d * d) / ts, grout = gw < 0.4 && (fx < gw || fz < gz * 0.8);
                let L = 0; for (const tc of TORCH) { const dd = Math.hypot((x - tc[0]) / 70, (y - 90) / 34); if (dd < 1) L += (1 - dd) * (1 - dd); }
                L = Math.min(1, L + clamp(1 - Math.hypot((x - 200) / 260, (y - 100) / 90), 0, 1) * 0.25);
                const worn = fbm(X / 30, Z / 30, 191, 3);
                let c;
                if (Math.abs(X) < 36 && worn < 0.72) {
                    const trim = Math.abs(X) > 30, motif = Math.abs(((Z / 14) % 2 + 2) % 2 - 1) * 14 > Math.abs(X) * 0.9 + 4 && Math.abs(X) < 22;
                    c = trim ? step(GOLD, 0.15 + L * 0.6 + (Math.floor(Z / 5) % 2 ? 0.2 : 0)) : ramp(CARPET, 0.2 + L * 0.6 + (motif ? 0.22 : 0) + (gnoise(x, y, 6, 192) - 0.5) * 0.3, x, y);
                } else {
                    let v = 0.2 + ((tx + tz) & 1) * 0.12 + hash(tx, tz, 193) * 0.14 + L * 0.5 + (gnoise(x, y, 9, 194) - 0.5) * 0.3;
                    if (!grout && gw < 0.4 && (fx < gw * 2 || fz < gz * 1.8)) v += 0.12;
                    if (Math.abs(fbm(X / 22, Z / 22, 195, 2) - 0.5) < 0.006 && d > 6) v = 0.02;
                    c = grout ? TILE[0] : ramp(TILE, v - clamp((y - 150) / 200, 0, 0.2), x, y);
                }
                put(x, y, mix(c, fire, Math.floor(L * 0.2 * 6 + bayer(x, y)) / 6));
            }
            shade(0, HZ + 4, BW, 2, black, 0.45);

            // Pilares con basa y capitel
            for (const tc of TORCH) {
                const cx = tc[0];
                for (let y = 0; y < HZ + 7; y++) {
                    const hw = y < 8 ? 13 : y < 11 ? 12 : y > 70 ? 14 : y > 66 ? 12 : 9;
                    for (let i = -hw; i <= hw; i++) {
                        const u = i / hw, seam = y % 14 === 13 || y === 10 || y === 66;
                        put(cx + i, y, seam ? PIL[1] : step(PIL, 0.62 - Math.abs(u + 0.25) * 0.55 + (vnoise(i / 2 + cx, y / 5, 196) - 0.5) * 0.2 + (y % 14 === 0 ? 0.1 : 0) + (y < 11 || y > 66 ? 0.1 : 0)));
                    }
                }
                shade(cx - 15, HZ + 7, 31, 2, black, 0.5);
                // Hachero
                rect(cx - 1, tc[1] + 2, 3, 2, IRON[2]); rect(cx - 2, tc[1], 5, 2, IRON[3]); rect(cx, tc[1] + 4, 1, 6, hex('4a3020')); rect(cx - 2, tc[1] - 1, 5, 1, IRON[4]);
                S.fires.push([cx, tc[1] - 1]);
                glow(cx, tc[1] - 4, 20, hex('ffc060'), 0.55);
                for (let k = 0; k < 9; k++) { line(cx - 12, 11, cx - 12 - k * 1.5, 11 + (9 - k) * 1.2, hex('5a566a')); }   // telaraña
            }
            // Estandartes
            for (const bx of [87, 313]) {
                rect(bx - 15, 12, 30, 1, GOLD[1]); put(bx - 16, 12, GOLD[3]); put(bx + 15, 12, GOLD[3]);
                for (let y = 13; y < 58; y++) for (let i = -12; i <= 12; i++) {
                    const tail = y > 48 ? (Math.abs(i) % 8 < 4 ? 58 - (4 - Math.abs(i) % 8) * 2 : 50 + (Math.abs(i) % 8 - 4) * 2) : 99;
                    if (y > tail || (hash(i, y, bx) > 0.985 && y > 40)) continue;
                    const fold = Math.sin(i * 0.8 + bx) * 0.16, edge = Math.abs(i) > 10 || y < 15;
                    put(bx + i, y, edge ? step(GOLD, 0.35 + fold + light(bx + i, y) * 0.4) : step(CARPET, 0.3 + fold + light(bx + i, y) * 0.55));
                }
                rect(bx, 22, 1, 18, GOLD[2]); rect(bx - 4, 27, 9, 1, GOLD[2]); rect(bx - 1, 20, 3, 2, GOLD[3]); rect(bx - 1, 40, 3, 2, GOLD[1]);   // espada bordada
            }
            // Cadenas, cajas, huesos y charco
            for (const c of [[112, 34], [290, 28], [168, 22], [232, 26]]) { for (let k = 0; k < c[1]; k++) put(c[0] + (k & 1), 12 + k, IRON[2 + (k & 1) * 2]); rect(c[0] - 1, 12 + c[1], 4, 1, IRON[3]); rect(c[0] - 1, 13 + c[1], 1, 2, IRON[3]); rect(c[0] + 2, 13 + c[1], 1, 2, IRON[3]); }
            const crate = (x, base, s) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) put(x + i, base - s + j, i === 0 || j === 0 || i === s - 1 || j === s - 1 || i === j || i === s - 1 - j ? hex('2e2018') : step(pal('3e2a20 54382a 6e4c34'), 0.4 + (i & 1) * 0.3)); shade(x, base, s + 2, 1, black, 0.5); };
            crate(62, 84, 11); crate(74, 85, 8); crate(66, 73, 7);
            for (let j = 0; j < 12; j++) for (let i = 0; i < 9; i++) put(330 + i, 72 + j, j === 2 || j === 9 ? IRON[2] : step(pal('3e2a20 54382a 6e4c34 8a6444'), 0.8 - Math.abs(i - 3) * 0.16));
            const bones = (x, y) => { const B = pal('8a8478 b8b0a0 e0d8c8'); ellipse(x, y - 3, 3, 3, B[2]); rect(x - 2, y, 5, 2, B[1]); put(x - 1, y - 3, black); put(x + 1, y - 3, black); put(x, y - 1, black); line(x + 5, y + 1, x + 13, y - 1, B[1]); line(x - 12, y + 2, x - 5, y + 1, B[1]); put(x + 13, y - 2, B[2]); put(x - 12, y + 1, B[2]); shade(x - 12, y + 2, 26, 1, black, 0.4); };
            bones(26, 116); bones(374, 106); bones(150, 146);
            ellipse(300, 130, 16, 3, hex('1a2a3a')); rect(292, 128, 9, 1, hex('4a6a80')); S.puddle = [300, 130];
            for (const tc of TORCH) glow(tc[0], 88, 44, fire, 0.22, 10);
        },
        anim(g, t, S) {
            S.fires.forEach((f, i) => { halo(g, f[0], f[1] - 3, 22, '#ff9a3c', t, i * 2.1); flame(g, f[0], f[1], t, 3, i * 1.7); embers(g, t, f[0], f[1] - 5, 5, 20 + i); });
            // Ojos al acecho tras la reja
            S.eyes.forEach((e, i) => { const ph = (t * 0.23 + i * 0.41) % 1; if (ph < 0.62 && !(ph > 0.28 && ph < 0.31)) { fill(g, e[0], e[1], 1, 1, '#ff3020'); fill(g, e[0] + 3, e[1], 1, 1, '#ff3020'); } });
            const ph = (t * 0.45) % 1;
            if (ph < 0.5) fill(g, S.puddle[0], 20 + ph * 2 * ph * 2 * 110, 1, 2, '#7aa0c0');
            else ripple(g, (ph - 0.5) * 3.2, S.puddle[0], S.puddle[1], 99, 0, '#7aa0c0');
            motes(g, t, 22, 21, 20, 14, 360, 120, '#ffd8a0', 1.2, -1.5);
        }
    };

    // ── Caché y dibujo ───────────────────────────────────────────────────────
    const cache = {};
    let frame = null, fg = null;
    function build(loc) {
        const S = { stars: [], lit: [], glows: [], smoke: [], lamps: [], fires: [], sparks: [] };
        buf = new Uint32Array(BW * BH);
        SCENES[loc].paint(S);
        console.assert(buf.every(v => v >>> 24 === 255), 'el fondo ' + loc + ' deja texels sin pintar');
        S.stars = S.stars.filter(s => buf[s[1] * BW + s[0]] === s[2]);   // solo titilan las que no tapó el paisaje
        S.canvas = document.createElement('canvas'); S.canvas.width = BW; S.canvas.height = BH;
        S.canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), BW, BH), 0, 0);
        buf = null;
        return S;
    }
    // t = segundos de animación (0 deja las capas animadas quietas)
    function draw(ctx, loc, t) {
        const key = SCENES[loc] ? loc : 'village', S = cache[key] || (cache[key] = build(key));
        if (!frame) { frame = document.createElement('canvas'); frame.width = BW; frame.height = BH; fg = frame.getContext('2d'); }
        fg.drawImage(S.canvas, 0, 0);
        SCENES[key].anim(fg, t, S);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frame, 0, 0, BW * 2, BH * 2);
    }

    window.TextRPG = window.TextRPG || {};
    window.TextRPG.Backgrounds = { draw: draw };
})();
