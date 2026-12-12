// Lantern Deep — canvas rendering.
// The left 920px is the maze seen through lantern light: explored stone
// is warm and readable, unexplored stone is a cold silhouette, and a
// radial falloff keeps the edges honest. The right 360px is the
// keeper's panel: oil, clock, counters, the fog-of-war map and help.
'use strict';
var LD = window.LD || (window.LD = {});

LD.VIEW_W = 920;
LD.TILE = 46;
LD.camera = { x: 0, y: 0 };

function hash2(x, y) {
  var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawWall(ctx, px, py, t, cx, cy, lit) {
  var v = hash2(cx, cy);
  ctx.fillStyle = lit ? (v > 0.5 ? '#5b64a0' : '#525c96') : '#2a3050';
  ctx.fillRect(px, py, t, t);
  ctx.fillStyle = lit ? '#7d88c4' : '#39406a';
  ctx.fillRect(px, py, t, 7);
  ctx.fillRect(px, py, 5, t);
  ctx.fillStyle = lit ? '#3d4472' : '#20263f';
  ctx.fillRect(px, py + t - 6, t, 6);
  ctx.fillRect(px + t - 5, py, 5, t);
  if (lit) {
    ctx.strokeStyle = 'rgba(20,24,48,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + t * (0.35 + v * 0.3));
    ctx.lineTo(px + t - 4, py + t * (0.35 + v * 0.3));
    ctx.stroke();
    if (v > 0.82) {
      ctx.fillStyle = 'rgba(255,183,71,0.5)';
      ctx.beginPath();
      ctx.arc(px + t * 0.72, py + t * 0.3, 2.2, 0, 6.29);
      ctx.fill();
    }
  }
}

function drawFloor(ctx, px, py, t, cx, cy, lit) {
  var even = (cx + cy) % 2 === 0;
  ctx.fillStyle = lit ? (even ? '#4a3f3a' : '#423832') : '#1b1a26';
  ctx.fillRect(px, py, t, t);
  if (lit) {
    var v = hash2(cx * 3, cy * 7);
    ctx.strokeStyle = 'rgba(24,18,14,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + t * 0.5);
    ctx.lineTo(px + t - 3, py + t * 0.5);
    ctx.moveTo(px + t * (0.3 + v * 0.4), py + 3);
    ctx.lineTo(px + t * (0.3 + v * 0.4), py + t * 0.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,160,0.10)';
    ctx.beginPath();
    ctx.arc(px + t * (0.25 + v * 0.5), py + t * (0.68 + v * 0.18), 2.6, 0, 6.29);
    ctx.fill();
  }
}

function drawKey(ctx, px, py, t, bob) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2 + bob);
  ctx.fillStyle = 'rgba(255,215,94,0.28)';
  ctx.beginPath();
  ctx.arc(2, 0, 18, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-6, 0, 7, 0, 6.29);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(15, 0);
  ctx.moveTo(10, 0); ctx.lineTo(10, 7);
  ctx.moveTo(15, 0); ctx.lineTo(15, 9);
  ctx.stroke();
  ctx.restore();
}

function drawGem(ctx, px, py, t, bob) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2 + bob);
  ctx.fillStyle = '#4fe3c1';
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(8, -2); ctx.lineTo(0, 12); ctx.lineTo(-8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(4, -3); ctx.lineTo(-3, -3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOil(ctx, px, py, t, bob) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2 + bob);
  ctx.fillStyle = '#b96a2c';
  roundRectPath(ctx, -7, -4, 14, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-5, 2, 10, 8);
  ctx.fillStyle = '#7a4218';
  ctx.fillRect(-3, -10, 6, 7);
  ctx.restore();
}

function drawTrap(ctx, px, py, t, sprung) {
  ctx.fillStyle = '#191d38';
  ctx.fillRect(px + 4, py + 4, t - 8, t - 8);
  ctx.fillStyle = sprung ? '#6b7194' : '#c7cbdd';
  for (var i = 0; i < 4; i++) {
    var bx = px + 9 + i * 8;
    ctx.beginPath();
    ctx.moveTo(bx, py + t - 9);
    ctx.lineTo(bx + 3.5, py + (sprung ? 20 : 11));
    ctx.lineTo(bx + 7, py + t - 9);
    ctx.closePath();
    ctx.fill();
  }
  if (!sprung) {
    ctx.fillStyle = 'rgba(255,92,92,0.85)';
    ctx.beginPath();
    ctx.arc(px + t / 2, py + 9, 2.6, 0, 6.29);
    ctx.fill();
  }
}

function drawExit(ctx, state, px, py, t) {
  var pulse = 0.5 + 0.5 * Math.sin(state.animT * 3);
  var sealed = state.keysHeld < state.keysNeed;
  // Beacon beam so the way out reads from across the room.
  var beam = ctx.createLinearGradient(0, py - 150, 0, py + t);
  beam.addColorStop(0, 'rgba(94,255,161,0)');
  beam.addColorStop(1, 'rgba(94,255,161,' + (0.28 + pulse * 0.14) + ')');
  ctx.fillStyle = beam;
  ctx.fillRect(px + t * 0.22, py - 150, t * 0.56, 150 + t);
  // Portal arch.
  ctx.fillStyle = sealed ? '#1d5c3d' : '#27e07f';
  roundRectPath(ctx, px + 5, py + 2, t - 10, t - 2, 16);
  ctx.fill();
  var inner = ctx.createRadialGradient(px + t / 2, py + t / 2, 2, px + t / 2, py + t / 2, t * 0.55);
  inner.addColorStop(0, sealed ? '#9fd8b8' : '#eafff2');
  inner.addColorStop(1, sealed ? '#14532f' : '#12a35c');
  ctx.fillStyle = inner;
  roundRectPath(ctx, px + 11, py + 8, t - 22, t - 10, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(8,40,24,0.88)';
  roundRectPath(ctx, px - 6, py - 24, t + 12, 17, 8);
  ctx.fill();
  ctx.strokeStyle = '#5effa1';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#d9ffe8';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sealed ? 'SEALED' : 'WAY OUT', px + t / 2, py - 12);
  if (sealed) {
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText(state.keysHeld + '/' + state.keysNeed, px + t / 2, py + t / 2 + 5);
  }
}

function drawGuard(ctx, guard, px, py, animT) {
  var bob = Math.sin(animT * 3.4 + guard.phase) * 3;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.fillStyle = 'rgba(10,8,26,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 20 - bob, 15, 5, 0, 0, 6.29);
  ctx.fill();
  var body = ctx.createLinearGradient(0, -22, 0, 22);
  body.addColorStop(0, guard.chasing ? '#8b4dff' : '#6a5acd');
  body.addColorStop(1, 'rgba(58,42,120,0.25)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-15, 20);
  ctx.quadraticCurveTo(-17, -14, 0, -22);
  ctx.quadraticCurveTo(17, -14, 15, 20);
  ctx.lineTo(9, 14); ctx.lineTo(4, 21); ctx.lineTo(-2, 14); ctx.lineTo(-8, 21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = guard.chasing ? '#ff5c5c' : '#d8ccff';
  ctx.beginPath();
  ctx.arc(-6, -8, 3, 0, 6.29);
  ctx.arc(6, -8, 3, 0, 6.29);
  ctx.fill();
  if (guard.chasing) {
    ctx.fillStyle = '#ff5c5c';
    ctx.font = 'bold 20px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -30);
  }
  ctx.restore();
}

function drawKeeper(ctx, state, px, py) {
  var p = state.player;
  var bob = p.moving ? Math.abs(Math.sin(state.animT * 11)) * 3 : Math.sin(state.animT * 2.2) * 1.2;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1.22, 1.22);
  ctx.fillStyle = 'rgba(8,8,20,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 20, 15, 5, 0, 0, 6.29);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#147d74';
  ctx.beginPath();
  ctx.moveTo(-13, 20 - bob);
  ctx.quadraticCurveTo(-15, -6 - bob, 0, -14 - bob);
  ctx.quadraticCurveTo(15, -6 - bob, 13, 20 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0e5f58';
  ctx.beginPath();
  ctx.moveTo(0, -14 - bob);
  ctx.quadraticCurveTo(15, -6 - bob, 13, 20 - bob);
  ctx.lineTo(2, 20 - bob);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#1b9c8f';
  ctx.beginPath();
  ctx.arc(0, -15 - bob, 11, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.face * 2, -13 - bob, 7, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#26304d';
  ctx.beginPath();
  ctx.arc(p.face * 4.5, -14 - bob, 1.6, 0, 6.29);
  ctx.fill();
  // Scarf.
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-8, -7 - bob, 16, 5);
  // Lantern, swinging at the keeper's side.
  var swing = Math.sin(state.animT * (p.moving ? 11 : 2.2)) * (p.moving ? 5 : 2);
  var lx = p.face * 16 + swing * 0.4, ly = 4 - bob + Math.abs(swing) * 0.5;
  ctx.strokeStyle = '#f2c79b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.face * 8, -2 - bob);
  ctx.lineTo(lx, ly - 8);
  ctx.stroke();
  var glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
  glow.addColorStop(0, 'rgba(255,205,110,0.85)');
  glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, 34, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#5a3a16';
  roundRectPath(ctx, lx - 6, ly - 9, 12, 17, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(lx - 3.5, ly - 5, 7, 10);
  ctx.restore();
}

function drawScene(ctx, state) {
  var m = state.maze, t = LD.TILE;
  ctx.fillStyle = '#0b0e1a';
  ctx.fillRect(0, 0, LD.VIEW_W, 720);
  if (!m) return;
  var viewCellsX = LD.VIEW_W / t, viewCellsY = 720 / t;
  var camX = state.player.x - viewCellsX / 2;
  var camY = state.player.y - viewCellsY / 2;
  camX = Math.max(0, Math.min(Math.max(0, m.w - viewCellsX), camX));
  camY = Math.max(0, Math.min(Math.max(0, m.h - viewCellsY), camY));
  if (m.w < viewCellsX) camX = (m.w - viewCellsX) / 2;
  if (m.h < viewCellsY) camY = (m.h - viewCellsY) / 2;
  LD.camera.x = camX;
  LD.camera.y = camY;
  var shakeX = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
  var shakeY = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
  function sx(cellX) { return (cellX - camX) * t + shakeX; }
  function sy(cellY) { return (cellY - camY) * t + shakeY; }

  var x0 = Math.max(0, Math.floor(camX)), x1 = Math.min(m.w - 1, Math.ceil(camX + viewCellsX));
  var y0 = Math.max(0, Math.floor(camY)), y1 = Math.min(m.h - 1, Math.ceil(camY + viewCellsY));
  var cy, cx;
  for (cy = y0; cy <= y1; cy++) {
    for (cx = x0; cx <= x1; cx++) {
      var lit = !!state.explored[LD.key(cx, cy)];
      if (m.grid[cy][cx] === 1) drawWall(ctx, sx(cx), sy(cy), t, cx, cy, lit);
      else drawFloor(ctx, sx(cx), sy(cy), t, cx, cy, lit);
    }
  }
  // Chalk marks.
  ctx.strokeStyle = 'rgba(240,236,210,0.9)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  Object.keys(state.chalk).forEach(function (k) {
    var parts = k.split(','), mx = +parts[0], my = +parts[1];
    var px = sx(mx), py = sy(my);
    ctx.beginPath();
    ctx.moveTo(px + 13, py + 13); ctx.lineTo(px + t - 13, py + t - 13);
    ctx.moveTo(px + t - 13, py + 13); ctx.lineTo(px + 13, py + t - 13);
    ctx.stroke();
  });
  state.traps.forEach(function (trap) {
    if (state.explored[LD.key(trap.x, trap.y)]) drawTrap(ctx, sx(trap.x), sy(trap.y), t, trap.sprung);
  });
  var bob = Math.sin(state.animT * 3) * 2.5;
  state.items.forEach(function (it) {
    if (it.taken || !state.explored[LD.key(it.x, it.y)]) return;
    if (it.kind === 'key') drawKey(ctx, sx(it.x), sy(it.y), t, bob);
    else if (it.kind === 'gem') drawGem(ctx, sx(it.x), sy(it.y), t, -bob);
    else drawOil(ctx, sx(it.x), sy(it.y), t, bob * 0.6);
  });
  // Exit shows when explored, pulsed, or simply in lantern sight.
  var exitNear = Math.hypot(m.exit.x + 0.5 - state.player.x, m.exit.y + 0.5 - state.player.y) < 7;
  if (state.explored[LD.key(m.exit.x, m.exit.y)] || state.pulse > 0 || exitNear) {
    drawExit(ctx, state, sx(m.exit.x), sy(m.exit.y), t);
  }
  // Waypoint flag.
  if (state.waypoint) {
    var wx = sx(state.waypoint.x) + t / 2, wy = sy(state.waypoint.y) + t / 2;
    ctx.strokeStyle = '#ff9d5c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wx, wy + 14); ctx.lineTo(wx, wy - 16);
    ctx.stroke();
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 16); ctx.lineTo(wx + 17, wy - 10); ctx.lineTo(wx, wy - 4);
    ctx.closePath();
    ctx.fill();
  }
  state.guards.forEach(function (guard) {
    if (state.explored[LD.key(Math.floor(guard.x), Math.floor(guard.y))] || guard.chasing) {
      drawGuard(ctx, guard, sx(guard.x), sy(guard.y), state.animT);
    }
  });
  drawKeeper(ctx, state, sx(state.player.x), sy(state.player.y));

  // Lantern falloff over the whole view.
  var lx = sx(state.player.x), ly = sy(state.player.y);
  var dark = ctx.createRadialGradient(lx, ly, 130, lx, ly, 560);
  dark.addColorStop(0, 'rgba(6,8,22,0)');
  dark.addColorStop(0.55, 'rgba(6,8,22,0.10)');
  dark.addColorStop(1, 'rgba(4,5,16,0.42)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, LD.VIEW_W, 720);
  var warm = ctx.createRadialGradient(lx, ly, 10, lx, ly, 240);
  warm.addColorStop(0, 'rgba(255,190,90,0.20)');
  warm.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, LD.VIEW_W, 720);

  // Compass pulse ring.
  if (state.pulse > 0) {
    var frac = 1 - state.pulse / 3.2;
    ctx.strokeStyle = 'rgba(120,220,255,' + (0.75 * (1 - frac)) + ')';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(lx, ly, 40 + frac * 620, 0, 6.29);
    ctx.stroke();
  }
  if (state.hurtFlash > 0) {
    ctx.fillStyle = 'rgba(255,60,60,' + (state.hurtFlash * 0.28) + ')';
    ctx.fillRect(0, 0, LD.VIEW_W, 720);
  }
  // Low-oil warning vignette.
  if (state.mode === 'play' && state.oil < 18) {
    var a = 0.16 + 0.12 * Math.sin(state.animT * 6);
    var warn = ctx.createRadialGradient(lx, ly, 200, lx, ly, 620);
    warn.addColorStop(0, 'rgba(0,0,0,0)');
    warn.addColorStop(1, 'rgba(0,0,0,' + a + ')');
    ctx.fillStyle = warn;
    ctx.fillRect(0, 0, LD.VIEW_W, 720);
  }
}

function statLine(ctx, x, y, label, value, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8f97c4';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = color || '#f2f0e2';
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.fillText(value, x + 316, y + 1);
}

function drawPanel(ctx, state) {
  var x = LD.VIEW_W;
  ctx.fillStyle = '#12162e';
  ctx.fillRect(x, 0, 360, 720);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(x, 0, 3, 720);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('Lantern Deep', x + 22, 48);
  ctx.fillStyle = '#aab2dd';
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillText('Find the keys. Reach the way out.', x + 23, 72);
  ctx.fillText('Mind the oil — darkness is patient.', x + 23, 92);

  // Oil bar: the clock you can see burning.
  var frac = Math.max(0, Math.min(1, state.oil / state.oilMax));
  ctx.fillStyle = '#8f97c4';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText('LANTERN OIL', x + 22, 126);
  ctx.textAlign = 'right';
  ctx.fillStyle = frac < 0.2 ? '#ff7a6b' : '#ffd98a';
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.fillText(Math.ceil(state.oil) + 's', x + 338, 127);
  ctx.fillStyle = '#232a4d';
  roundRectPath(ctx, x + 22, 136, 316, 18, 9);
  ctx.fill();
  var oilGrad = ctx.createLinearGradient(x + 22, 0, x + 338, 0);
  oilGrad.addColorStop(0, '#ff8a3c');
  oilGrad.addColorStop(1, '#ffd75e');
  ctx.fillStyle = frac < 0.2 ? '#ff5c4d' : oilGrad;
  if (frac > 0) {
    roundRectPath(ctx, x + 22, 136, Math.max(18, 316 * frac), 18, 9);
    ctx.fill();
  }

  statLine(ctx, x + 22, 186, 'LEVEL', String(state.level));
  statLine(ctx, x + 22, 216, 'TIME', LD.fmtTime(state.elapsed));
  statLine(ctx, x + 22, 246, 'STEPS', String(state.steps));
  statLine(ctx, x + 22, 276, 'BRASS KEYS', state.keysHeld + ' / ' + state.keysNeed, '#ffd75e');
  statLine(ctx, x + 22, 306, 'GEMS', String(state.gems), '#4fe3c1');

  LD.drawMinimap(ctx, state, x + 22, 326, 316, 218);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8f97c4';
  ctx.font = '13.5px Verdana, sans-serif';
  var help = [
    'WASD / arrows — walk      Shift — dash',
    'Click — waypoint flag / chalk mark',
    'Space — chalk    Q — compass pulse',
    'R — restart level    M — mute'
  ];
  help.forEach(function (line, i) { ctx.fillText(line, x + 22, 574 + i * 21); });

  if (state.message && state.messageT > 0) {
    ctx.fillStyle = 'rgba(255,183,71,0.14)';
    roundRectPath(ctx, x + 16, 660, 328, 48, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,183,71,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffe9bd';
    ctx.font = '14px Georgia, serif';
    wrapText(ctx, state.message, x + 28, 680, 304, 18, 2);
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  var words = text.split(' '), line = '', lines = 0;
  for (var i = 0; i < words.length; i++) {
    var test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = words[i];
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function overlayCard(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(5,7,18,0.66)';
  ctx.fillRect(0, 0, LD.VIEW_W, 720);
  var w = 560, h = 120 + lines.length * 30 + 70;
  var x = (LD.VIEW_W - w) / 2, y = (720 - h) / 2;
  ctx.fillStyle = '#171c3a';
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(title, LD.VIEW_W / 2, y + 62);
  ctx.fillStyle = '#e8eaf6';
  ctx.font = '19px Georgia, serif';
  lines.forEach(function (line, i) {
    ctx.fillText(line, LD.VIEW_W / 2, y + 112 + i * 30);
  });
  ctx.fillStyle = '#5effa1';
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.fillText(footer, LD.VIEW_W / 2, y + h - 34);
}

LD.render = function (ctx, state) {
  drawScene(ctx, state);
  drawPanel(ctx, state);
  if (state.mode === 'title') {
    overlayCard(ctx, 'Lantern Deep', [
      'A maze, a lantern, and oil that will not wait.',
      'Gather every brass key to unseal the glowing way out.',
      'Chalk your dead ends. Pulse the compass when lost.',
      'Beware the wraiths — they hunt by lantern-light.'
    ], 'Press ENTER or click to descend');
  } else if (state.mode === 'clear' && state.clearStats) {
    var s = state.clearStats;
    overlayCard(ctx, 'Level ' + s.level + ' cleared!', [
      'Time  ' + LD.fmtTime(s.time) + '      Steps  ' + s.steps,
      'Gems  ' + s.gems + '      Oil to spare  ' + s.oilLeft + 's',
      'Grade:  ' + s.grade,
      'The next maze is larger, and less kind.'
    ], 'Press ENTER for level ' + (s.level + 1));
  } else if (state.mode === 'dark') {
    overlayCard(ctx, 'The lantern died', [
      'Darkness keeps what it catches.',
      'You reached level ' + state.level + ' in ' + LD.fmtTime(state.elapsed) +
        ' and ' + state.steps + ' steps.',
      'Oil flasks and a stingier dash go a long way.'
    ], 'Press ENTER to try level ' + state.level + ' again');
  }
};
