// Lantern Deep — the fog-of-war map.
// Only cells the lantern has lit are drawn; the rest is honest darkness.
// The exit beacon and unclaimed keys appear when explored, or for a few
// seconds after a compass pulse. Chalk marks and the waypoint flag are
// always shown — they are the keeper's own memory.
'use strict';
var LD = window.LD || (window.LD = {});

LD.drawMinimap = function (ctx, state, x, y, w, h) {
  var m = state.maze;
  ctx.save();
  ctx.fillStyle = '#10142a';
  ctx.strokeStyle = '#3a4066';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c9cdea';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP — lit as you explore', x + 14, y + 24);
  if (!m) { ctx.restore(); return; }

  var pad = 12, top = 34;
  var cw = (w - pad * 2) / m.w;
  var ch = (h - top - pad) / m.h;
  var cell = Math.min(cw, ch);
  var ox = x + (w - cell * m.w) / 2;
  var oy = y + top + (h - top - pad - cell * m.h) / 2;

  for (var cy = 0; cy < m.h; cy++) {
    for (var cx = 0; cx < m.w; cx++) {
      if (!state.explored[LD.key(cx, cy)]) continue;
      ctx.fillStyle = m.grid[cy][cx] === 1 ? '#66709f' : '#2e2a33';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  // Chalk marks: pale crosses the keeper left behind.
  ctx.strokeStyle = '#e8e4c8';
  ctx.lineWidth = Math.max(1.4, cell * 0.16);
  Object.keys(state.chalk).forEach(function (k) {
    var parts = k.split(','), cx = +parts[0], cy = +parts[1];
    var px = ox + (cx + 0.5) * cell, py = oy + (cy + 0.5) * cell, r = cell * 0.3;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  });
  var pulseOn = state.pulse > 0;
  // Unclaimed keys, when seen or pulsed.
  state.items.forEach(function (it) {
    if (it.kind !== 'key' || it.taken) return;
    if (!pulseOn && !state.explored[LD.key(it.x, it.y)]) return;
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.arc(ox + (it.x + 0.5) * cell, oy + (it.y + 0.5) * cell, Math.max(2.6, cell * 0.3), 0, 6.29);
    ctx.fill();
  });
  // The way out: a green beacon dot with a ring.
  var exitSeen = pulseOn || state.explored[LD.key(m.exit.x, m.exit.y)];
  if (exitSeen) {
    var ex = ox + (m.exit.x + 0.5) * cell, ey = oy + (m.exit.y + 0.5) * cell;
    ctx.strokeStyle = '#5effa1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(4, cell * 0.55), 0, 6.29);
    ctx.stroke();
    ctx.fillStyle = '#5effa1';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(2.4, cell * 0.28), 0, 6.29);
    ctx.fill();
  }
  // Waypoint flag planted with the mouse.
  if (state.waypoint) {
    var wx = ox + (state.waypoint.x + 0.5) * cell;
    var wy = oy + (state.waypoint.y + 0.5) * cell;
    ctx.strokeStyle = '#ff9d5c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx, wy + cell * 0.4);
    ctx.lineTo(wx, wy - cell * 0.45);
    ctx.stroke();
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath();
    ctx.moveTo(wx, wy - cell * 0.45);
    ctx.lineTo(wx + cell * 0.55, wy - cell * 0.28);
    ctx.lineTo(wx, wy - cell * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  // The keeper, warm and unmistakable.
  var p = state.player;
  if (p) {
    ctx.fillStyle = '#ffb347';
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ox + p.x * cell, oy + p.y * cell, Math.max(3, cell * 0.34), 0, 6.29);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
};
