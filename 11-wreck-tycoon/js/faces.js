// Code-drawn faces for buildings. Pure drawing: no game state in here, so art can replace it later.
// Faces.draw(ctx, x, y, s, mood, o): x,y = point between the eyes, s = eye radius in pixels
//   o = { lx, ly: look direction -1..1, seed, t: clock, lm: landmark id, lite: skip small details }
window.Faces = (function () {
  var INK = '#1d2333', TAU = 6.283;
  function dot(c, x, y, rx, ry, f) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry == null ? rx : ry), 0, 0, TAU); c.fill(); }
  function line(c, w, pts, col) { c.strokeStyle = col || INK; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); }
  function drop(c, x, y, r) { c.fillStyle = '#6fd3ff'; c.strokeStyle = '#2a7fb0'; c.lineWidth = Math.max(0.6, r * 0.25); c.beginPath(); c.moveTo(x, y - r * 1.6); c.quadraticCurveTo(x + r * 1.3, y, x, y + r); c.quadraticCurveTo(x - r * 1.3, y, x, y - r * 1.6); c.fill(); c.stroke(); }
  function eye(c, x, y, rx, ry, px, py, pr, lid) {
    if (lid === 1) { line(c, rx * 0.32, [x - rx, y, x, y + ry * 0.25, x + rx, y]); return; }
    dot(c, x, y, rx + rx * 0.16, ry + rx * 0.16, INK); dot(c, x, y, rx, ry, '#fff');
    dot(c, x + px * (rx - pr) * 0.9, y + py * (ry - pr) * 0.9, pr, pr, INK);
    dot(c, x + px * (rx - pr) * 0.9 - pr * 0.3, y + py * (ry - pr) * 0.9 - pr * 0.35, pr * 0.3, pr * 0.3, '#fff');
    if (lid) { c.save(); c.beginPath(); c.ellipse(x, y, rx + rx * 0.2, ry + rx * 0.2, 0, 0, TAU); c.clip(); c.fillStyle = INK; c.fillRect(x - rx * 2, y - ry * 2, rx * 4, ry * 2 * lid + ry); c.restore(); }
  }
  function draw(c, x, y, s, mood, o) {
    if (window.Art && Art.ready) { Art.face(c, x, y, s, mood, o, function () { extra(c, x, y, s, mood, o, s * 1.25, Math.max(1, s * 0.26)); }); return; }
    var t = o.t, sd = o.seed || 0, v = sd % 3, gap = s * 1.25, rx = s * (v === 1 ? 0.86 : 1), ry = s * (v === 1 ? 1.2 : 1), lx = o.lx || 0, ly = o.ly || 0, my = y + s * 2.1, k, w = Math.max(1, s * 0.26);
    var big = v === 2 ? 1.22 : 1; // one eye larger on some buildings
    if (mood === 'idle') {
      var blink = ((t * 0.6 + sd * 0.37) % 3) < 0.12;
      if (o.lm === 'castle') { line(c, w, [x - gap - rx, y, x - gap + rx, y]); line(c, w, [x + gap - rx, y, x + gap + rx, y]); line(c, w * 0.8, [x - s * 0.6, my, x + s * 0.7, my - s * 0.2]); }
      else {
        eye(c, x - gap, y, rx, ry, lx * 0.4, 0.1, s * 0.42, blink ? 1 : 0.28); eye(c, x + gap, y, rx * big, ry * big, lx * 0.4, 0.1, s * 0.42, blink ? 1 : 0.28);
        c.strokeStyle = INK; c.lineWidth = w * 0.8; c.beginPath(); c.arc(x, my - s * 0.6, s * 0.7, 0.4, 2.74); c.stroke();
      }
    } else if (mood === 'peek') {
      eye(c, x - gap, y, rx, ry, lx, ly, s * 0.46, 0.1); eye(c, x + gap, y, rx * big, ry * big, lx, ly, s * 0.46, 0.1);
      line(c, w, [x - gap - s, y - ry - s * 0.5, x - gap + s * 0.7, y - ry - s * 0.2]); line(c, w, [x + gap - s * 0.7, y - ry - s * 0.9, x + gap + s, y - ry - s * 0.8]);
      dot(c, x + lx * s * 0.4, my, s * 0.28, s * 0.22, INK);
    } else if (mood === 'scared') {
      eye(c, x - gap, y, rx * 1.15, ry * 1.2, lx, ly, s * 0.24); eye(c, x + gap, y, rx * 1.15 * big, ry * 1.2 * big, lx, ly, s * 0.24);
      line(c, w, [x - gap - s, y - ry * 1.3 - s * 0.1, x - gap + s * 0.6, y - ry * 1.3 - s * 0.7]); line(c, w, [x + gap - s * 0.6, y - ry * 1.3 - s * 0.7, x + gap + s, y - ry * 1.3 - s * 0.1]);
      c.strokeStyle = INK; c.lineWidth = w; c.beginPath(); for (k = 0; k <= 8; k++) { var wx = x - s * 1.2 + k * s * 0.3, wy = my + (k % 2 ? 1 : -1) * s * 0.22 * (1 + 0.4 * Math.sin(t * 30 + k)); if (k) c.lineTo(wx, wy); else c.moveTo(wx, wy); } c.stroke();
      if (!o.lite) for (k = 0; k < 2; k++) { var p = (t * 1.4 + k * 0.5 + sd * 0.21) % 1, side = k ? 1 : -1; drop(c, x + side * (gap + rx * 1.7 + p * s * 0.8), y - s * 0.8 + p * p * s * 3, s * 0.34 * (1 - p * 0.4)); }
    } else if (mood === 'beg') {
      eye(c, x - gap, y, rx * 1.2, ry * 1.25, lx * 0.3, 0.2, s * 0.85); eye(c, x + gap, y, rx * 1.2, ry * 1.25, lx * 0.3, 0.2, s * 0.85);
      dot(c, x - gap + s * 0.35, y + s * 0.5, s * 0.2, s * 0.2, '#fff'); dot(c, x + gap + s * 0.35, y + s * 0.5, s * 0.2, s * 0.2, '#fff');
      line(c, w, [x - gap - s, y - ry * 1.35, x - gap + s * 0.5, y - ry * 1.35 - s * 0.8]); line(c, w, [x + gap - s * 0.5, y - ry * 1.35 - s * 0.8, x + gap + s, y - ry * 1.35]);
      c.strokeStyle = INK; c.lineWidth = w; c.beginPath(); c.arc(x, my + s * 0.5, s * 0.6, 3.5, 5.92); c.stroke();
      for (k = 0; k < 2; k++) { var q = (t * 1.1 + k * 0.5) % 1; drop(c, x + (k ? 1 : -1) * (gap + s * 0.2), y + s * 1.3 + q * s * 2.2, s * 0.36); }
    } else if (mood === 'hurt' || mood === 'scream') {
      var r = rx * 0.95;
      line(c, w * 1.4, [x - gap - r, y - r * 0.8, x - gap + r * 0.8, y, x - gap - r, y + r * 0.8]); line(c, w * 1.4, [x + gap + r, y - r * 0.8, x + gap - r * 0.8, y, x + gap + r, y + r * 0.8]);
      dot(c, x, my + s * 0.4, s * (mood === 'scream' ? 1.1 : 0.8), s * (mood === 'scream' ? 1.5 : 0.9), INK); dot(c, x, my + s * (mood === 'scream' ? 1.1 : 0.8), s * 0.55, s * 0.45, '#ff6b7d');
    } else if (mood === 'dizzy') {
      for (k = -1; k <= 1; k += 2) { dot(c, x + k * gap, y, rx * 1.15, ry * 1.15, '#fff'); c.strokeStyle = INK; c.lineWidth = w * 0.7; c.beginPath(); for (var a = 0; a < 14; a++) { var rr = a / 14 * rx, an = a * 0.9 + t * 9; c.lineTo(x + k * gap + Math.cos(an) * rr, y + Math.sin(an) * rr); } c.stroke(); }
      line(c, w, [x - s, my, x - s * 0.3, my + s * 0.3, x + s * 0.3, my - s * 0.2, x + s, my + s * 0.2]);
    } else if (mood === 'phew') {
      for (k = -1; k <= 1; k += 2) { c.strokeStyle = INK; c.lineWidth = w; c.beginPath(); c.arc(x + k * gap, y - s * 0.2, rx * 0.8, 0.3, 2.84); c.stroke(); }
      dot(c, x, my, s * 0.35, s * 0.4, INK); drop(c, x + gap + rx * 1.4, y - s * 0.6, s * 0.4);
      var f = (t * 0.9) % 1; if (!o.lite) dot(c, x + s * (0.8 + f * 1.6), my + s * 0.1, s * (0.25 + f * 0.5), s * (0.2 + f * 0.4), 'rgba(255,255,255,' + (0.8 * (1 - f)).toFixed(2) + ')');
    } else if (mood === 'panic') {
      eye(c, x - gap, y, rx * 1.3, ry * 1.35, lx * 0.8, ly, s * 0.22); eye(c, x + gap, y, rx * 1.3 * big, ry * 1.35 * big, lx * 0.8, ly, s * 0.22);
      var o2 = 1 + 0.25 * Math.sin(t * 26); dot(c, x, my + s * 0.5, s * 0.95, s * 1.1 * o2, INK); dot(c, x + Math.sin(t * 22) * s * 0.2, my + s * 0.95, s * 0.5, s * 0.4, '#ff6b7d');
    } else if (mood === 'pant') {
      eye(c, x - gap, y, rx, ry, 0, 0.5, s * 0.4, 0.5); eye(c, x + gap, y, rx, ry, 0, 0.5, s * 0.4, 0.5);
      dot(c, x, my, s * 0.8, s * 0.55, INK); var tl = 0.9 + 0.3 * Math.sin(t * 12); c.fillStyle = '#ff6b7d'; c.beginPath(); c.ellipse(x + s * 0.2, my + s * 0.6 * tl, s * 0.42, s * 0.85 * tl, 0, 0, TAU); c.fill();
      for (k = 0; k < 2; k++) { var g = (t * 1.6 + k * 0.5) % 1; dot(c, x + (k ? 1 : -1) * s * (1.4 + g * 1.4), my + s * 0.2, s * (0.25 + g * 0.4), s * (0.2 + g * 0.35), 'rgba(255,255,255,' + (0.85 * (1 - g)).toFixed(2) + ')'); }
    } else if (mood === 'whistle') {
      eye(c, x - gap, y, rx, ry, Math.sin(t * 2) > 0 ? 0.9 : -0.9, -0.6, s * 0.42); eye(c, x + gap, y, rx, ry, Math.sin(t * 2) > 0 ? 0.9 : -0.9, -0.6, s * 0.42);
      dot(c, x + s * 0.3, my, s * 0.36, s * 0.36, INK); drop(c, x - gap - rx * 1.5, y, s * 0.36);
      var n = (t * 0.8) % 1, nx = x + s * (1.4 + n * 1.8), ny = my - n * s * 2.6; c.globalAlpha *= 1 - n; dot(c, nx, ny, s * 0.36, s * 0.28, '#fff'); line(c, w * 0.7, [nx + s * 0.3, ny, nx + s * 0.3, ny - s * 1.1, nx + s * 0.8, ny - s * 0.8], '#fff'); c.globalAlpha /= Math.max(0.01, 1 - n);
    } else if (mood === 'taunt') {
      eye(c, x - gap, y, rx * 1.25, ry * 1.35, 0, 0, s * 0.35); line(c, w, [x + gap - rx, y + s * 0.2, x + gap, y - s * 0.35, x + gap + rx, y + s * 0.2]);
      dot(c, x - gap, y + ry * 1.5, rx * 0.8, s * 0.3, '#ff8d9b'); // pulled-down eyelid
      c.strokeStyle = INK; c.lineWidth = w; c.beginPath(); c.arc(x, my - s * 0.4, s * 1.1, 0.2, 2.94); c.stroke();
      c.save(); c.translate(x, my + s * 0.6); c.rotate(Math.sin(t * 20) * 0.35); c.fillStyle = '#ff5e78'; c.strokeStyle = INK; c.lineWidth = w * 0.6; c.beginPath(); c.ellipse(0, s * 0.8, s * 0.55, s * 1.2, 0, 0, TAU); c.fill(); c.stroke(); c.restore();
    } else if (mood === 'dead') {
      for (k = -1; k <= 1; k += 2) { line(c, w * 1.3, [x + k * gap - rx * 0.7, y - rx * 0.7, x + k * gap + rx * 0.7, y + rx * 0.7]); line(c, w * 1.3, [x + k * gap + rx * 0.7, y - rx * 0.7, x + k * gap - rx * 0.7, y + rx * 0.7]); }
      dot(c, x, my + s * 0.2, s * 0.8, s * 0.7, INK); dot(c, x + s * 0.5, my + s * 0.9, s * 0.35, s * 0.6, '#ff6b7d');
    } else if (mood === 'angry') {
      eye(c, x - gap, y, rx, ry, lx, ly, s * 0.4, 0.15); eye(c, x + gap, y, rx, ry, lx, ly, s * 0.4, 0.15);
      line(c, w * 1.7, [x - gap - s, y - ry * 1.2, x - gap + s, y - ry * 0.35]); line(c, w * 1.7, [x + gap + s, y - ry * 1.2, x + gap - s, y - ry * 0.35]);
      c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = w; c.beginPath(); c.rect(x - s, my - s * 0.35, s * 2, s * 0.8); c.fill(); c.stroke(); for (k = -1; k <= 1; k++) line(c, w * 0.5, [x + k * s * 0.5, my - s * 0.35, x + k * s * 0.5, my + s * 0.45]);
    } else if (mood === 'cheer') {
      for (k = -1; k <= 1; k += 2) { c.strokeStyle = INK; c.lineWidth = w * 1.3; c.beginPath(); c.arc(x + k * gap, y + s * 0.4, rx * 0.9, 3.4, 6.03); c.stroke(); }
      c.fillStyle = INK; c.beginPath(); c.arc(x, my - s * 0.5, s * 1.2, 0, 3.14); c.fill(); dot(c, x, my + s * 0.2, s * 0.6, s * 0.35, '#ff6b7d');
    }
    if (o.lm) extra(c, x, y, s, mood, o, gap, w);
  }
  // each landmark keeps its own trait whatever its mood is
  function extra(c, x, y, s, mood, o, gap, w) {
    var t = o.t, k;
    if (o.lm === 'townhall') { // mayor: moustache and monocle
      c.fillStyle = '#6b4a2b'; c.strokeStyle = INK; c.lineWidth = w * 0.6;
      for (k = -1; k <= 1; k += 2) { c.beginPath(); c.moveTo(x, y + s * 1.25); c.quadraticCurveTo(x + k * s * 1.4, y + s * 0.8, x + k * s * 2.3, y + s * (1.6 + 0.2 * Math.sin(t * 8))); c.quadraticCurveTo(x + k * s, y + s * 2.1, x, y + s * 1.6); c.fill(); c.stroke(); }
      c.strokeStyle = '#ffd23f'; c.lineWidth = w; c.beginPath(); c.arc(x + gap, y, s * 1.45, 0, TAU); c.stroke(); line(c, w * 0.6, [x + gap + s * 1.4, y + s * 0.3, x + gap + s * 1.9, y + s * 2.6], '#ffd23f');
    } else if (o.lm === 'bank') { // miser: top hat, gold tooth
      c.fillStyle = INK; c.fillRect(x - s * 1.5, y - s * 4.1, s * 3, s * 2.3); c.fillRect(x - s * 2.4, y - s * 2.1, s * 4.8, s * 0.5); c.fillStyle = '#5ee07a'; c.fillRect(x - s * 1.5, y - s * 2.7, s * 3, s * 0.5);
      c.fillStyle = '#ffd23f'; c.fillRect(x + s * 0.1, y + s * 1.9, s * 0.45, s * 0.5);
    } else if (o.lm === 'plant') { // hot head: steam from both ears
      for (k = 0; k < 4; k++) { var p = (t * (mood === 'idle' ? 0.6 : 1.8) + k * 0.25) % 1, sd = k % 2 ? 1 : -1; dot(c, x + sd * s * (3 + p * 2.4), y - s * p * 2.6, s * (0.4 + p), s * (0.35 + p * 0.8), 'rgba(255,255,255,' + (0.8 * (1 - p)).toFixed(2) + ')'); }
      dot(c, x - gap - s * 1.3, y + s * 1.2, s * 0.5, s * 0.3, 'rgba(255,60,40,0.55)'); dot(c, x + gap + s * 1.3, y + s * 1.2, s * 0.5, s * 0.3, 'rgba(255,60,40,0.55)');
    } else if (o.lm === 'stadium') { // fan: headband and waving flags
      c.fillStyle = '#ff4d4d'; c.fillRect(x - s * 2.6, y - s * 2.1, s * 5.2, s * 0.6); dot(c, x, y - s * 1.8, s * 0.42, s * 0.42, '#fff');
      for (k = -1; k <= 1; k += 2) { var a = Math.sin(t * (mood === 'idle' ? 3 : 11) + k) * 0.5; c.save(); c.translate(x + k * s * 3.4, y + s * 1.5); c.rotate(a); line(c, w * 0.8, [0, 0, 0, -s * 3]); c.fillStyle = k > 0 ? '#ffd23f' : '#4fc3f7'; c.fillRect(0, -s * 3, k * s * 1.6, s * 1.1); c.restore(); }
    } else if (o.lm === 'castle') { // snob: crown
      c.fillStyle = '#ffd23f'; c.strokeStyle = INK; c.lineWidth = w * 0.6; c.beginPath(); c.moveTo(x - s * 1.7, y - s * 1.7); [-1.9, -1, 0, 1, 1.9].forEach(function (q, i) { c.lineTo(x + q * s, y - s * (i % 2 ? 2.4 : 3.8)); }); c.lineTo(x + s * 1.7, y - s * 1.7); c.closePath(); c.fill(); c.stroke();
    }
  }
  // two cartoon legs under a running building; ph = step phase, z = height in pixels
  function legs(c, x, y, w, len, ph, col) {
    if (window.Art && Art.ready) { Art.legs(c, x, y, w, len, ph, col === '#7b3fe4'); return; }
    for (var k = -1; k <= 1; k += 2) {
      var a = Math.sin(ph + (k > 0 ? Math.PI : 0)), fx = x + k * w * 0.26 + a * len * 0.7, fy = y + len * (0.85 - Math.max(0, Math.cos(ph + (k > 0 ? Math.PI : 0))) * 0.45);
      line(c, Math.max(2, len * 0.2), [x + k * w * 0.26, y - 1, x + k * w * 0.26 + a * len * 0.45, y + len * 0.4, fx, fy], INK);
      c.fillStyle = col || '#e8443a'; c.strokeStyle = INK; c.lineWidth = Math.max(1, len * 0.08); c.beginPath(); c.ellipse(fx + len * 0.12, fy, len * 0.3, len * 0.17, 0, 0, TAU); c.fill(); c.stroke();
    }
  }
  return { draw: draw, legs: legs };
})();
