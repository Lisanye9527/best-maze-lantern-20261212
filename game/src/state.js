// Lantern Deep — game state and rules.
// One object, LD.state, holds the whole run: the maze, the keeper, the
// oil clock, keys, guards, traps, chalk marks and the fog-of-war map.
// Rendering and input only read and poke this state; every rule lives
// here so the game can be reasoned about in one place.
'use strict';
var LD = window.LD || (window.LD = {});

// How each depth of the descent is tuned. Past level 5 the maze keeps
// growing a little and the guards keep coming.
LD.levelSpec = function (level) {
  var table = [
    { w: 17, h: 13, keys: 1, guards: 0, traps: 0, oil: 95 },
    { w: 21, h: 15, keys: 2, guards: 1, traps: 0, oil: 115 },
    { w: 23, h: 17, keys: 2, guards: 2, traps: 6, oil: 130 },
    { w: 27, h: 19, keys: 3, guards: 3, traps: 10, oil: 150 },
    { w: 31, h: 21, keys: 3, guards: 4, traps: 14, oil: 170 }
  ];
  if (level <= table.length) return table[level - 1];
  var extra = level - table.length;
  return { w: 31 + extra * 2, h: 21 + extra * 2, keys: 3, guards: 4 + extra, traps: 14 + extra * 2, oil: 170 + extra * 15 };
};

LD.newRun = function (seed) {
  return {
    mode: 'title',           // title | play | clear | dark
    level: 1,
    seedBase: seed || (Math.floor(Math.random() * 1e9) + 1),
    totalTime: 0, totalSteps: 0, totalGems: 0, clears: 0,
    maze: null, player: null, guards: [], items: [], traps: [],
    explored: {}, chalk: {}, waypoint: null,
    oil: 0, oilMax: 1, elapsed: 0, steps: 0, keysHeld: 0, keysNeed: 0,
    gems: 0, pulse: 0, shake: 0, hurtFlash: 0, message: '', messageT: 0,
    lastCell: '', stepParity: 0, animT: 0, grade: '', clearStats: null,
    shotMode: false
  };
};

// Scatter `count` pickups of `kind` on floor cells at least `minDist`
// walking steps from the start, never on a taken cell.
function scatter(state, kind, count, minDist, taken, rand) {
  var m = state.maze;
  var dist = LD.distances(m.grid, m.w, m.h, m.start.x, m.start.y);
  var spots = [];
  for (var y = 1; y < m.h - 1; y++) {
    for (var x = 1; x < m.w - 1; x++) {
      if (m.grid[y][x] !== 0 || dist[y][x] < minDist) continue;
      if (taken[LD.key(x, y)]) continue;
      spots.push({ x: x, y: y });
    }
  }
  for (var i = spots.length - 1; i > 0; i--) {
    var j = Math.floor(rand() * (i + 1));
    var tmp = spots[i]; spots[i] = spots[j]; spots[j] = tmp;
  }
  for (var k = 0; k < Math.min(count, spots.length); k++) {
    var s = spots[k];
    taken[LD.key(s.x, s.y)] = true;
    if (kind === 'trap') state.traps.push({ x: s.x, y: s.y, sprung: false });
    else state.items.push({ kind: kind, x: s.x, y: s.y, taken: false });
  }
}

LD.startLevel = function (state, level) {
  var spec = LD.levelSpec(level);
  var seed = (state.seedBase + level * 7919) >>> 0;
  var maze = LD.buildMaze(spec.w, spec.h, seed);
  var rand = maze.rand;
  state.level = level;
  state.maze = maze;
  state.player = { x: maze.start.x + 0.5, y: maze.start.y + 0.5, face: 1, moving: false, dashing: false };
  state.guards = [];
  state.items = [];
  state.traps = [];
  state.explored = {};
  state.chalk = {};
  state.waypoint = null;
  state.oil = spec.oil;
  state.oilMax = spec.oil;
  state.elapsed = 0;
  state.steps = 0;
  state.keysHeld = 0;
  state.keysNeed = spec.keys;
  state.gems = 0;
  state.pulse = 0;
  state.shake = 0;
  state.hurtFlash = 0;
  state.lastCell = LD.key(maze.start.x, maze.start.y);
  state.mode = 'play';

  var taken = {};
  taken[LD.key(maze.start.x, maze.start.y)] = true;
  taken[LD.key(maze.exit.x, maze.exit.y)] = true;

  // Keys hide in the farthest dead ends — the maze makes you earn them.
  var dist = LD.distances(maze.grid, maze.w, maze.h, maze.start.x, maze.start.y);
  var ends = LD.deadEnds(maze.grid, maze.w, maze.h).filter(function (e) {
    return !taken[LD.key(e.x, e.y)] && dist[e.y][e.x] > 6;
  });
  ends.sort(function (a, b) { return dist[b.y][b.x] - dist[a.y][a.x]; });
  var keySpots = ends.slice(0, Math.max(spec.keys * 3, spec.keys));
  for (var i = 0; i < spec.keys && keySpots.length; i++) {
    var at = Math.floor(rand() * keySpots.length);
    var spot = keySpots.splice(at, 1)[0];
    taken[LD.key(spot.x, spot.y)] = true;
    state.items.push({ kind: 'key', x: spot.x, y: spot.y, taken: false });
  }
  while (state.items.filter(function (it) { return it.kind === 'key'; }).length < spec.keys) {
    scatter(state, 'key', 1, 8, taken, rand);
  }
  scatter(state, 'gem', 6 + level * 2, 4, taken, rand);
  scatter(state, 'oil', 2 + Math.floor(level / 2), 6, taken, rand);
  scatter(state, 'trap', spec.traps, 7, taken, rand);

  // Guards wake far from the entrance and patrol between random cells.
  for (var g = 0; g < spec.guards; g++) {
    var gx = maze.exit.x, gy = maze.exit.y, guard = 0;
    while (guard++ < 200) {
      var cx = 1 + Math.floor(rand() * (maze.w - 2));
      var cy = 1 + Math.floor(rand() * (maze.h - 2));
      if (maze.grid[cy][cx] === 0 && dist[cy][cx] > 14 && !taken[LD.key(cx, cy)]) { gx = cx; gy = cy; break; }
    }
    state.guards.push({
      x: gx + 0.5, y: gy + 0.5, homeX: gx, homeY: gy,
      path: [], repath: rand() * 2, chasing: false, phase: rand() * 6.28
    });
  }
  LD.reveal(state);
  LD.say(state, level === 1
    ? 'Find the brass key, then reach the glowing way out.'
    : 'Level ' + level + ' — deeper, darker. ' + spec.keys + ' keys seal the way out.');
};

LD.say = function (state, text) {
  state.message = text;
  state.messageT = 4.5;
};

// The lantern lights a radius around the keeper; lit cells stay on the
// map forever. That is the whole fog-of-war rule.
LD.reveal = function (state) {
  var m = state.maze, p = state.player;
  if (!m || !p) return;
  var r = 3;
  for (var y = Math.floor(p.y) - r; y <= Math.floor(p.y) + r; y++) {
    for (var x = Math.floor(p.x) - r; x <= Math.floor(p.x) + r; x++) {
      if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
      var dx = x + 0.5 - p.x, dy = y + 0.5 - p.y;
      if (dx * dx + dy * dy <= 10.5) state.explored[LD.key(x, y)] = true;
    }
  }
};

function isWall(state, cx, cy) {
  var m = state.maze;
  if (cx < 0 || cy < 0 || cx >= m.w || cy >= m.h) return true;
  return m.grid[cy][cx] === 1;
}

// Circle-vs-grid collision, resolved per axis so the keeper slides
// along walls instead of sticking to them.
function tryMove(state, dx, dy) {
  var p = state.player, r = 0.3;
  function blocked(x, y) {
    return isWall(state, Math.floor(x - r), Math.floor(y - r)) ||
           isWall(state, Math.floor(x + r), Math.floor(y - r)) ||
           isWall(state, Math.floor(x - r), Math.floor(y + r)) ||
           isWall(state, Math.floor(x + r), Math.floor(y + r));
  }
  if (!blocked(p.x + dx, p.y)) p.x += dx;
  if (!blocked(p.x, p.y + dy)) p.y += dy;
}

LD.toggleChalk = function (state, cx, cy) {
  var m = state.maze;
  if (cx < 0 || cy < 0 || cx >= m.w || cy >= m.h || m.grid[cy][cx] !== 0) return;
  var k = LD.key(cx, cy);
  if (state.chalk[k]) delete state.chalk[k];
  else { state.chalk[k] = true; LD.audio.chalk(); }
};

LD.compassPulse = function (state) {
  if (state.mode !== 'play' || state.pulse > 0) return;
  if (state.oil <= 4) { LD.say(state, 'Too little oil for a compass pulse.'); return; }
  state.oil -= 3;
  state.pulse = 3.2;
  LD.audio.pulse();
  LD.say(state, 'The compass ring shows the way out and every key — briefly.');
};

function gradeFor(state) {
  var m = state.maze;
  var solution = LD.pathTo(m.grid, m.w, m.h, m.start.x, m.start.y, m.exit.x, m.exit.y).length;
  var score = solution * 2.2 / Math.max(1, state.steps) + state.oil / state.oilMax;
  if (score > 1.55) return 'S — Lantern Master';
  if (score > 1.25) return 'A — Sure-footed';
  if (score > 0.95) return 'B — Steady flame';
  if (score > 0.7) return 'C — Out, at least';
  return 'D — Singed but breathing';
}

function clearLevel(state) {
  state.mode = 'clear';
  state.clears += 1;
  state.totalTime += state.elapsed;
  state.totalSteps += state.steps;
  state.totalGems += state.gems;
  state.grade = gradeFor(state);
  state.clearStats = {
    level: state.level, time: state.elapsed, steps: state.steps,
    gems: state.gems, oilLeft: Math.ceil(state.oil), grade: state.grade
  };
  LD.audio.clear();
}

function caught(state, guard) {
  state.oil = Math.max(0, state.oil - 12);
  state.hurtFlash = 0.7;
  state.shake = 0.5;
  state.player.x = state.maze.start.x + 0.5;
  state.player.y = state.maze.start.y + 0.5;
  guard.x = guard.homeX + 0.5;
  guard.y = guard.homeY + 0.5;
  guard.path = [];
  guard.chasing = false;
  LD.audio.caught();
  LD.say(state, 'A wraith snuffed your lantern! You wake at the entrance, 12 oil poorer.');
  LD.reveal(state);
}

// One simulation step. `input` is {x, y, dash} with x/y in -1..1.
LD.update = function (state, dt, input) {
  state.animT += dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
  if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt);
  if (state.pulse > 0) state.pulse = Math.max(0, state.pulse - dt);
  if (state.mode !== 'play') return;

  var p = state.player;
  var len = Math.hypot(input.x, input.y);
  p.moving = len > 0.01;
  p.dashing = p.moving && input.dash;
  if (p.moving) {
    var speed = p.dashing ? 6.6 : 4.3;
    tryMove(state, input.x / len * speed * dt, input.y / len * speed * dt);
    if (input.x !== 0) p.face = input.x > 0 ? 1 : -1;
  }
  state.elapsed += dt;
  state.oil -= dt * (p.dashing ? 1.9 : 1);
  if (state.oil <= 0) {
    state.oil = 0;
    state.mode = 'dark';
    LD.audio.dark();
    return;
  }

  var cellX = Math.floor(p.x), cellY = Math.floor(p.y);
  var cellKey = LD.key(cellX, cellY);
  if (cellKey !== state.lastCell) {
    state.lastCell = cellKey;
    state.steps += 1;
    state.stepParity += 1;
    if (p.moving) LD.audio.step();
    // A dead end earns a hint the first time you blunder into it.
    var m = state.maze, neighbours = 0;
    if (!isWall(state, cellX - 1, cellY)) neighbours++;
    if (!isWall(state, cellX + 1, cellY)) neighbours++;
    if (!isWall(state, cellX, cellY - 1)) neighbours++;
    if (!isWall(state, cellX, cellY + 1)) neighbours++;
    if (neighbours === 1 && !state.chalk[cellKey] &&
        !(cellX === m.exit.x && cellY === m.exit.y)) {
      LD.say(state, 'Dead end. Press Space to chalk it and never return.');
    }
  }
  LD.reveal(state);

  // Pickups.
  for (var i = 0; i < state.items.length; i++) {
    var it = state.items[i];
    if (it.taken || it.x !== cellX || it.y !== cellY) continue;
    it.taken = true;
    if (it.kind === 'key') {
      state.keysHeld += 1;
      LD.audio.key();
      if (state.keysHeld >= state.keysNeed) {
        LD.audio.unlock();
        LD.say(state, 'Every key found — the way out is unsealed. Follow the beacon!');
      } else {
        LD.say(state, 'Brass key ' + state.keysHeld + ' of ' + state.keysNeed + '. The seal holds.');
      }
    } else if (it.kind === 'gem') {
      state.gems += 1;
      LD.audio.gem();
    } else if (it.kind === 'oil') {
      state.oil = Math.min(state.oilMax, state.oil + 25);
      LD.audio.oil();
      LD.say(state, 'Oil flask: +25 oil.');
    }
  }

  // Traps bite once, then stay sprung and harmless.
  for (var t = 0; t < state.traps.length; t++) {
    var trap = state.traps[t];
    if (!trap.sprung && trap.x === cellX && trap.y === cellY) {
      trap.sprung = true;
      state.oil = Math.max(0, state.oil - 6);
      state.hurtFlash = 0.5;
      state.shake = 0.35;
      LD.audio.hurt();
      LD.say(state, 'Spike trap! 6 oil spilled. It will not bite twice.');
    }
  }

  // The way out.
  if (cellX === state.maze.exit.x && cellY === state.maze.exit.y) {
    if (state.keysHeld >= state.keysNeed) { clearLevel(state); return; }
    if (state.messageT <= 0) {
      LD.say(state, 'Sealed. It wants ' + state.keysNeed + ' brass keys; you hold ' + state.keysHeld + '.');
    }
  }

  // Guards: patrol at a drift, chase along real paths when close.
  var distToPlayer = null;
  for (var g = 0; g < state.guards.length; g++) {
    var guard = state.guards[g];
    guard.repath -= dt;
    var gx = Math.floor(guard.x), gy = Math.floor(guard.y);
    if (!distToPlayer) {
      distToPlayer = LD.distances(state.maze.grid, state.maze.w, state.maze.h, cellX, cellY);
    }
    var near = distToPlayer[gy] && distToPlayer[gy][gx] >= 0 && distToPlayer[gy][gx] <= 6;
    guard.chasing = !!near;
    if (guard.repath <= 0 || !guard.path.length) {
      guard.repath = near ? 0.45 : 2.5;
      var tx, ty;
      if (near) { tx = cellX; ty = cellY; }
      else {
        tx = gx; ty = gy;
        for (var tries = 0; tries < 40; tries++) {
          var rx = 1 + Math.floor(Math.random() * (state.maze.w - 2));
          var ry = 1 + Math.floor(Math.random() * (state.maze.h - 2));
          if (state.maze.grid[ry][rx] === 0) { tx = rx; ty = ry; break; }
        }
      }
      guard.path = LD.pathTo(state.maze.grid, state.maze.w, state.maze.h, gx, gy, tx, ty).slice(1);
    }
    if (guard.path.length) {
      var next = guard.path[0];
      var dx = next[0] + 0.5 - guard.x, dy = next[1] + 0.5 - guard.y;
      var d = Math.hypot(dx, dy);
      var gSpeed = guard.chasing ? 3.1 : 1.7;
      if (d < 0.06) guard.path.shift();
      else {
        guard.x += dx / d * gSpeed * dt;
        guard.y += dy / d * gSpeed * dt;
      }
    }
    if (Math.hypot(guard.x - p.x, guard.y - p.y) < 0.55) {
      caught(state, guard);
      return;
    }
  }
};

LD.fmtTime = function (seconds) {
  var s = Math.max(0, Math.floor(seconds));
  var m = Math.floor(s / 60);
  var r = s % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
};
