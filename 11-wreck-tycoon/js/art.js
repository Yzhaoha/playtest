// Drawn art (assets/art, cut by tools/slice-art.py). Until everything has loaded, or if it fails, the game keeps its code-drawn look.
window.Art = (function () {
  var V = '31', FILES = ['truck', 'blocks', 'faces', 'ground', 'props', 'townhall', 'blade', 'icons', 'base', 'land', 'cracks', 'body', 'engine', 'wheels', 'armor', 'ball'], im = {}, left = FILES.length, A = { ready: false, im: im }, cache = {};
  var INK = '#1d2333';
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  FILES.forEach(function (f) { var i = new Image(); i.onload = function () { im[f] = i; if (!--left) { try { prepare(); A.ready = true; if (A.onready) A.onready(); } catch (e) { A.error = e; } } }; i.src = 'assets/art/' + f + '.webp?v=' + V; });

  // yellow paint -> another colour, windows and tyres stay
  function repaint(src, fn) {
    var c = canvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0);
    var d; try { d = x.getImageData(0, 0, c.width, c.height); } catch (e) { return c; } // file:// pages may not read pixels back
    var p = d.data; for (var i = 0; i < p.length; i += 4) if (p[i + 3] > 8 && p[i] > 70 && p[i + 2] < p[i + 1] * 0.62 && p[i + 1] > p[i] * 0.45) { var q = fn(p[i], p[i + 1], p[i + 2]); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; }
    x.putImageData(d, 0, 0); return c;
  }
  function prepare() {
    A.crew = repaint(im.truck, function (r, g, b) { return [r * 0.28, g * 0.72, r]; });
    A.pat = [0, 1, 2, 3].map(function (k) { var c = canvas(256, 256); c.getContext('2d').drawImage(im.ground, k * 256, 0, 256, 256, 0, 0, 256, 256); return c; });
  }
  // ground texture k covering `size` world units per repeat
  A.fill = function (ctx, k, size) { var key = 'p' + k + '/' + size, p = cache[key]; if (!p) { p = ctx.createPattern(A.pat[k], 'repeat'); if (p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix().scale(size / 256)); cache[key] = p; } ctx.fillStyle = p; };

  // one cube face, tinted, optionally with a window
  A.tile = function (k, tint, win) {
    var key = k + '|' + (tint || '') + (win ? 'w' : ''), c = cache[key]; if (c) return c;
    c = canvas(64, 64); var x = c.getContext('2d'); x.drawImage(im.blocks, k % 4 * 96, (k >> 2) * 96, 96, 96, 0, 0, 64, 64);
    if (tint) { x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, 64, 64); x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.16; x.fillRect(0, 0, 64, 64); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    if (win) x.drawImage(im.blocks, 24, 2 * 96 + 23, 48, 50, 14, 13, 36, 38);
    cache[key] = c; return c;
  };
  A.cube = function (tint, n) {
    n = n || 40; var key = 'c' + tint + n, c = cache[key]; if (c) return c;
    c = canvas(n, n); var x = c.getContext('2d'), m = n * 0.06; function put() { x.drawImage(im.props, 3 * 128, 0, 128, 128, -m, -m, n + m * 2, n + m * 2); }
    put(); x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, n, n); x.globalCompositeOperation = 'destination-in'; put(); cache[key] = c; return c;
  };
  A.prop = function (ctx, k, x, y, w, h) { ctx.drawImage(im.props, k * 128, 0, 128, 128, x, y, w, h); };

  // which cube faces a building is made of
  A.skin = function (b, m, vari, shade) {
    if (m === 'glass') { var g = b.kind === 'tower' ? 13 : 12; return { top: A.tile(g), wall: A.tile(g), win: A.tile(g) }; }
    if (m === 'steel') return { top: A.tile(14), wall: A.tile(14), win: A.tile(14) };
    if (b.gold) return { top: A.tile(3), wall: A.tile(7), win: A.tile(11) };
    if (b.boss && b.lm === 'townhall') return { top: A.tile(15), wall: A.tile(15, '#f3e6d2'), win: A.tile(15, '#f3e6d2', true) };
    if (b.kind === 'shed') return { top: A.tile(1), wall: A.tile(5), win: A.tile(9) };
    if (b.kind === 'brick' && !b.boss) return { top: A.tile(2), wall: A.tile(6), win: A.tile(10) };
    var w = b.wallTint || (b.wallTint = shade(b.top, -0.14));
    return { top: A.tile(0, b.vars ? b.vars[vari & 3] : b.top), wall: A.tile(4, w), win: A.tile(4, w, true) };
  };

  // icon atlas, same order as tools/slice-art.py writes it
  var NAMES = ('wood brick glass stone steel coin gem bp gear w_rocket w_saw w_quake w_tnt w_zap w_drone w_laser w_twister e_rocket e_saw e_quake e_tnt e_zap e_drone e_laser e_twister ' +
    'p_power p_area p_haste p_engine p_size p_greed p_xp p_crit u_power u_size u_speed u_value u_time u_xp g_garage g_arms g_base g_tasks f_hq f_smelter f_scrap f_market f_radar ' +
    's_wrecker s_gold s_titan s_turbo s_magnet s_legend s_runner b_fuel b_head b_scrap b_gold b_tnt crate crate2').split(' '), IDX = {};
  NAMES.forEach(function (n, k) { IDX[n] = k; });
  A.names = NAMES;
  A.icon = function (c, name, x, y, size, rot, sy) { var k = IDX[name]; c.save(); c.translate(x, y); if (sy) c.scale(1, sy); if (rot) c.rotate(rot); c.drawImage(im.icons, k % 10 * 96, (k / 10 | 0) * 96, 96, 96, -size / 2, -size / 2, size, size); c.restore(); };

  // ---- parts bolted on the truck ----
  // outline of the scoop in each of the five truck drawings, so a better blade (or a drill) can take its place
  var SCOOP = [[52, 6, 176, 6, 172, 75, 152, 75, 149, 60, 141, 60, 136, 51, 90, 51, 84, 60, 76, 60, 73, 75, 52, 75], [105, 51, 127, 2, 216, 28, 219, 78, 198, 99, 190, 92, 178, 87, 176, 76, 160, 69, 157, 64, 128, 54, 122, 55],
    [156, 79, 174, 50, 223, 50, 223, 160, 162, 160, 159, 140, 162, 110, 160, 92], [97, 180, 106, 140, 124, 128, 186, 97, 223, 168, 135, 218], [38, 218, 54, 132, 60, 129, 166, 129, 187, 218]];
  function bare(img) {
    var c = canvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'destination-out';
    SCOOP.forEach(function (p, v) { x.beginPath(); for (var k = 0; k < p.length; k += 2) x.lineTo(v * 224 + p[k], p[k + 1]); x.fill(); }); return c;
  }
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  // grey steel -> set colour; outline and dark inside stay, highlights stay white
  function steel(c, col, amt) {
    var x = c.getContext('2d'), d, q = rgb(col); if (amt) q = q.map(function (n, k) { return [203, 210, 222][k] * (1 - amt) + n * amt; }); try { d = x.getImageData(0, 0, c.width, c.height); } catch (e) { return c; }
    for (var p = d.data, i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; if (Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) > 70) continue; var l = (p[i] + p[i + 1] + p[i + 2]) / 765, f = Math.max(0, Math.min(1, (l - 0.2) / 0.5)), w = Math.max(0, l - 0.8) * 561; for (var k = 0; k < 3; k++) p[i + k] = p[i + k] * (1 - f) + Math.min(255, q[k] * Math.min(1, l * 1.32) + w) * f; }
    x.putImageData(d, 0, 0); return c;
  }
  // full set: respray the bodywork (any bright paint except windows and lamps)
  function respray(c, hex) {
    var x = c.getContext('2d'), d, q = rgb(hex); try { d = x.getImageData(0, 0, c.width, c.height); } catch (e) { return c; }
    for (var p = d.data, i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue; var r = p[i], g = p[i + 1], b = p[i + 2], m = Math.max(r, g, b), n = Math.min(r, g, b);
      if (m - n < 60 || m < 70 || b > 170 && g > 110 && b > r + 30 && b >= g || r > 150 && g < 75 && b < 75) continue;
      var v = m / 255, w = Math.max(0, (r + g + b) / 765 - 0.68) * 330; p[i] = Math.min(255, q[0] * v + w); p[i + 1] = Math.min(255, q[1] * v + w); p[i + 2] = Math.min(255, q[2] * v + w);
    }
    x.putImageData(d, 0, 0); return c;
  }
  A.level = function (star) { return star >= 5 ? 2 : star >= 3 ? 1 : 0; };
  var CS = 384, SHEET = { blade: 'blade', engine: 'engine', tracks: 'wheels', plate: 'armor' }, BODY = { l1: 0, l2: 1, l3: 2, dozer: 3, crane: 4, drill: 5 };
  // one level of a part (five views) in its set's colour; row 3-5 of the wheels are the far side
  function strip(slot, part, far) { var c = canvas(CS * 5, CS); c.getContext('2d').drawImage(im[SHEET[slot]], 0, (A.level(part.star) + (far ? 3 : 0)) * CS, CS * 5, CS, 0, 0, CS * 5, CS); return steel(c, part.col, slot === 'engine' || slot === 'tracks' ? 0.4 : 0); } // engine and wheels stay mostly metal
  // The whole truck as one sheet of five views: body for its tier plus every fitted part, each in the right order front to back.
  var dressed = [];
  A.dress = function (type, T, parts) {
    parts = parts || {}; var name = type === 'loader' ? 'l' + (T || 0) : type, key = 'dr' + name, k; for (k in SHEET) if (parts[k]) key += k + parts[k].col + A.level(parts[k].star); if (parts.paint) key += parts.paint;
    if (cache[key]) return cache[key];
    var c = canvas(CS * 5, CS), x = c.getContext('2d'), bl = parts.blade, b, cone = type === 'drill' && bl;
    if (!bl) bl = type === 'dozer' ? { col: '#c3ccd9', star: 3 } : name !== 'l0' && type === 'loader' ? { col: '#ffc21a', star: 1 } : null;
    if (type === 'drill') bl = null;
    if (name === 'l0') { b = canvas(CS * 5, CS); var bx = b.getContext('2d'), src = bl ? bare(im.truck) : im.truck; for (k = 0; k < 5; k++) bx.drawImage(src, k * 224, 0, 224, 224, k * CS + 80, 80, 224, 224); }
    else { b = canvas(CS * 5, CS); b.getContext('2d').drawImage(im.body, 0, BODY[name] * CS, CS * 5, CS, 0, 0, CS * 5, CS); if (cone) steel(b, cone.col); }
    if (parts.paint) respray(b, parts.paint);
    var B = bl && strip('blade', bl), E = parts.engine && strip('engine', parts.engine), W = parts.tracks && strip('tracks', parts.tracks), F = parts.tracks && strip('tracks', parts.tracks, true), P = parts.plate && strip('plate', parts.plate);
    for (var v = 0; v < 5; v++) (v < 2 ? [B, F, b, W, P, E] : v === 2 ? [F, b, W, P, E, B] : [F, E, b, W, P, B]).forEach(function (l) { if (l) x.drawImage(l, v * CS, 0, CS, CS, v * CS, 0, CS, CS); });
    dressed.push(key); if (dressed.length > 8) delete cache[dressed.shift()];
    return cache[key] = c;
  };
  var CROP = { blade: [3, 154, 164, 172], engine: [1, 52, 158, 176], tracks: [3, 72, 118, 210], plate: [3, 82, 84, 196] };
  A.partIcon = function (slot, col, star) {
    var c = canvas(96, 96), x = c.getContext('2d'), q = CROP[slot], p = { col: col, star: star };
    [slot === 'tracks' && strip(slot, p, true), strip(slot, p)].forEach(function (l) { if (l) x.drawImage(l, q[0] * CS + q[1], q[2], q[3], q[3], 0, 0, 96, 96); }); return c;
  };

  // truck seen from 8 sides: 5 drawings, 3 mirrored, small tilts in between
  A.truck = function (ctx, img, x, y, size, ang, sx, sy) {
    var cw = img.height; size *= cw / 224;
    var o = Math.round(ang / (Math.PI / 4)), rest = ang - o * Math.PI / 4; o = ((o % 8) + 8) % 8; // 0 right, 2 down, 4 left, 6 up
    var v = [2, 3, 4, 3, 2, 1, 0, 1][o], flip = o === 3 || o === 4 || o === 5;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rest * 0.8); ctx.scale((flip ? -1 : 1) * (sx || 1), sy || 1); ctx.drawImage(img, v * cw, 0, cw, cw, -size / 2, -size / 2, size, size); ctx.restore();
  };

  A.vehicle = function (c, type, T, x, y, r, a, t, sx, sy, parts) {
    A.truck(c, type === 'crew' ? A.crew : A.dress(type, T, parts), x, y - r * 0.5, r * 3.05, Math.atan2(Math.sin(a) * 0.72, Math.cos(a)), sx, sy);
  };
  A.ball = function (c, x, y, r) { c.drawImage(im.ball, x - r * 1.12, y - r * 1.34, r * 2.36, r * 2.36); };

  // ---- faces ----
  var E = { white: 0, pupil: 1, shut: 8, x: 9, spiral: 10, beg: 11, worry: 16, angry: 17, up: 18 }, M = { smile: 4, wavy: 5, scream: 6, sad: 7, teeth: 12, pant: 13, dot: 14, taunt: 15, sweat: 20, tear: 21, puff: 22, note: 23 };
  function part(c, k, x, y, size, flip, rot, a) {
    if (a != null) { c.save(); c.globalAlpha *= a; }
    if (flip || rot) { c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1); c.drawImage(im.faces, k % 8 * 128, (k >> 3) * 128, 128, 128, -size / 2, -size / 2, size, size); c.restore(); }
    else c.drawImage(im.faces, k % 8 * 128, (k >> 3) * 128, 128, 128, x - size / 2, y - size / 2, size, size);
    if (a != null) c.restore();
  }
  A.face = function (c, x, y, s, mood, o, extra) {
    var t = o.t, sd = o.seed || 0, v = sd % 3, u = s * 2.95, gap = s * 1.12, big = v === 2 ? 1.18 : 1, lx = o.lx || 0, ly = o.ly || 0, my = y + s * 1.95, k, p;
    function eyes(sc, pup, lid, dx, dy) {
      for (var q = -1; q <= 1; q += 2) {
        var z = sc * (q > 0 ? big : 1), ex = x + q * gap * (sc > 1.1 ? 1.12 : 1);
        part(c, E.white, ex, y, u * z); part(c, E.pupil, ex + dx * s * z * 0.42, y + dy * s * z * 0.42, u * z * pup);
        if (lid) { c.save(); c.beginPath(); c.arc(ex, y, s * z * 1.12, 0, 6.283); c.clip(); c.fillStyle = INK; c.fillRect(ex - s * 2, y - s * 2, s * 4, s * 2 - s * z * 1.1 + s * z * 2.2 * lid); c.restore(); }
      }
    }
    function pair(id, dy, sc, mirror) { part(c, id, x - gap, y + (dy || 0), u * (sc || 1), false); part(c, id, x + gap, y + (dy || 0), u * (sc || 1) * (id === E.shut ? 1 : 1), mirror); }
    if (mood === 'idle') { if (((t * 0.6 + sd * 0.37) % 3) < 0.12) pair(E.up, 0, 0.9); else eyes(1, 1, 0.3, lx * 0.6, 0.35); part(c, M.smile, x, my, u); }
    else if (mood === 'peek') { eyes(1, 1, 0, lx, ly); part(c, E.up, x - gap, y - s * 1.45, u * 0.8); part(c, E.up, x + gap, y - s * 1.7, u * 0.8); part(c, M.dot, x + lx * s * 0.4, my, u); }
    else if (mood === 'scared') { eyes(1.15, 0.62, 0, lx, ly); part(c, E.worry, x - gap, y - s * 1.6, u * 0.8, false, -0.3); part(c, E.worry, x + gap, y - s * 1.6, u * 0.8, false, 0.3); part(c, M.wavy, x + Math.sin(t * 40) * s * 0.08, my + s * 0.1, u); if (!o.lite) for (k = 0; k < 2; k++) { p = (t * 1.4 + k * 0.5 + sd * 0.21) % 1; part(c, M.sweat, x + (k ? 1 : -1) * (gap + s * 1.6 + p * s * 0.8), y - s * 0.8 + p * p * s * 3, u * 0.7 * (1 - p * 0.4)); } }
    else if (mood === 'beg') { pair(E.beg, 0, 1.15); part(c, E.worry, x - gap, y - s * 1.6, u * 0.8, false, -0.35); part(c, E.worry, x + gap, y - s * 1.6, u * 0.8, false, 0.35); part(c, M.sad, x, my + s * 0.2, u); for (k = 0; k < 2; k++) { p = (t * 1.1 + k * 0.5) % 1; part(c, M.tear, x + (k ? 1 : -1) * (gap + s * 0.2), y + s * 1.2 + p * s * 2, u * 0.6); } }
    else if (mood === 'hurt' || mood === 'scream') { pair(E.shut, 0, 1.15, true); part(c, M.scream, x, my + s * (mood === 'scream' ? 0.7 : 0.4), u * (mood === 'scream' ? 1.35 : 0.95)); }
    else if (mood === 'dizzy') { part(c, E.spiral, x - gap, y, u * 1.1, false, t * 8); part(c, E.spiral, x + gap, y, u * 1.1, false, -t * 8); part(c, M.wavy, x, my, u); }
    else if (mood === 'phew') { part(c, E.up, x - gap, y, u * 0.95, false, Math.PI); part(c, E.up, x + gap, y, u * 0.95, false, Math.PI); part(c, M.dot, x, my, u); part(c, M.sweat, x + gap + s * 1.4, y - s * 0.6, u * 0.8); p = (t * 0.9) % 1; if (!o.lite) part(c, M.puff, x + s * (1 + p * 1.7), my, u * (0.4 + p * 0.6), false, 0, 1 - p); }
    else if (mood === 'panic') { eyes(1.3, 0.5, 0, lx * 0.8, ly); part(c, M.scream, x + Math.sin(t * 22) * s * 0.1, my + s * 0.75, u * (1.05 + 0.14 * Math.sin(t * 26))); }
    else if (mood === 'pant') { eyes(1, 1, 0.48, 0, 0.6); part(c, M.pant, x, my + s * (0.35 + 0.1 * Math.sin(t * 12)), u * 1.1); for (k = 0; k < 2; k++) { p = (t * 1.6 + k * 0.5) % 1; part(c, M.puff, x + (k ? 1 : -1) * s * (1.6 + p * 1.5), my + s * 0.3, u * (0.35 + p * 0.5), false, 0, 1 - p); } }
    else if (mood === 'whistle') { p = Math.sin(t * 2) > 0 ? 0.9 : -0.9; eyes(1, 1, 0, p, -0.6); part(c, M.dot, x + s * 0.3, my, u * 1.1); part(c, M.sweat, x - gap - s * 1.5, y, u * 0.7); p = (t * 0.8) % 1; part(c, M.note, x + s * (1.5 + p * 1.9), my - p * s * 2.6, u * 0.85, false, 0, 1 - p); }
    else if (mood === 'taunt') { part(c, E.white, x - gap, y, u * 1.3); part(c, E.pupil, x - gap, y, u * 0.95); part(c, E.shut, x + gap, y, u, true); part(c, M.taunt, x, my + s * 0.75, u * 1.25, false, Math.sin(t * 20) * 0.14); }
    else if (mood === 'dead') { pair(E.x, 0, 1.1); part(c, M.pant, x, my + s * 0.3, u); }
    else if (mood === 'angry') { eyes(1, 1, 0, lx, ly); part(c, E.angry, x - gap, y - s * 1.0, u * 1.05); part(c, E.angry, x + gap, y - s * 1.0, u * 1.05, true); part(c, M.teeth, x, my + s * 0.1, u); }
    else if (mood === 'cheer') { pair(E.up, s * 0.1, 1.05); part(c, M.pant, x, my + s * 0.2, u * 1.05); }
    if (o.lm === 'townhall') { var tw = s * 5.4, ts = s * 3.7; c.drawImage(im.townhall, 512, 0, 256, 256, x - tw / 2, y + s * 1.45 - tw / 2 + Math.sin(t * 8) * s * 0.08, tw, tw); c.drawImage(im.townhall, 256, 0, 256, 256, x + gap - ts * 0.41, y - ts * 0.4, ts, ts); }
    else if (o.lm) {
      var w = function (k, wx, wy, size, rot, a, px, py) { c.save(); c.translate(wx, wy); if (rot) c.rotate(rot); if (a != null) c.globalAlpha *= a; c.drawImage(im.land, k * 128, 256, 128, 128, -size * (px == null ? 0.5 : px), -size * (py == null ? 0.5 : py), size, size); c.restore(); };
      if (o.lm === 'bank') { w(0, x, y - s * 2.75, s * 5.6, Math.sin(t * 3) * 0.04); c.save(); c.beginPath(); c.rect(x, my - s * 0.15, s * 1.2, s * 0.85); c.clip(); w(1, x + s * 0.5, my + s * 0.4, s * 1.15); c.restore(); }
      else if (o.lm === 'plant') { w(3, x - gap - s * 1.4, y + s * 1.5, s * 1.35, 0, 0.75); w(3, x + gap + s * 1.4, y + s * 1.5, s * 1.35, 0, 0.75); for (k = 0; k < 4; k++) { p = (t * (mood === 'idle' ? 0.6 : 1.8) + k * 0.25) % 1; w(2, x + (k % 2 ? 1 : -1) * s * (3.1 + p * 2.2), y - s * p * 2.8, s * (1 + p * 1.7), 0, 1 - p * p); } }
      else if (o.lm === 'stadium') { w(4, x + s * 0.45, y - s * 1.75, s * 6.2); for (k = -1; k <= 1; k += 2) w(k < 0 ? 5 : 6, x + k * s * 3.6, y + s * 1.9, s * 3.6, Math.sin(t * (mood === 'idle' ? 3 : 11) + k) * 0.45, 1, 0.24, 0.95); }
      else if (o.lm === 'castle') w(7, x, y - s * 2.9, s * 4.6, Math.sin(t * 2.4) * 0.05);
    }
  };
  A.legs = function (c, x, y, w, len, ph, purple) {
    var L = len * 1.75;
    for (var k = -1; k <= 1; k += 2) { var a = Math.sin(ph + (k > 0 ? Math.PI : 0)), run = ph !== 0, id = (run && a > 0 ? 5 : 4) + (purple ? 2 : 0); c.save(); c.translate(x + k * w * 0.24, y); if (run && a <= 0) c.scale(-1, 1); A.prop(c, id, -L * 0.18, -L * 0.12, L, L); c.restore(); }
  };
  A.INK = INK; A.canvas = canvas;
  return A;
})();
