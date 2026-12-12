// Lantern Deep — seeded maze generation.
// A maze is a grid of cells: 1 = wall, 0 = floor. Generation is a
// recursive-backtracker carve on the odd lattice, then a light "braid"
// pass knocks out a few extra walls so the maze has loops to escape
// through instead of one forced corridor. Everything is driven by a
// seeded PRNG so a given seed always builds the same maze.
'use strict';
var LD = window.LD || (window.LD = {});

// Small fast PRNG (mulberry32). Same seed, same stream, everywhere.
LD.rng = function (seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

LD.key = function (x, y) { return x + ',' + y; };

// Build a maze `w` x `h` cells (both odd). Returns the grid plus the
// start and exit cells: start near the top-left, exit the floor cell
// farthest from the start by walking distance, so the way out is always
// a real journey.
LD.buildMaze = function (w, h, seed) {
  var rand = LD.rng(seed);
  var grid = [];
  for (var y = 0; y < h; y++) {
    var row = [];
    for (var x = 0; x < w; x++) row.push(1);
    grid.push(row);
  }
  var stack = [[1, 1]];
  grid[1][1] = 0;
  var dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    var cur = stack[stack.length - 1];
    var options = [];
    for (var i = 0; i < dirs.length; i++) {
      var nx = cur[0] + dirs[i][0], ny = cur[1] + dirs[i][1];
      if (nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && grid[ny][nx] === 1) {
        options.push([nx, ny, cur[0] + dirs[i][0] / 2, cur[1] + dirs[i][1] / 2]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    var pick = options[Math.floor(rand() * options.length)];
    grid[pick[3]][pick[2]] = 0;
    grid[pick[1]][pick[0]] = 0;
    stack.push([pick[0], pick[1]]);
  }
  // Braid: remove ~8% of removable interior walls to open loops.
  for (var by = 1; by < h - 1; by++) {
    for (var bx = 1; bx < w - 1; bx++) {
      if (grid[by][bx] !== 1) continue;
      var horiz = grid[by][bx - 1] === 0 && grid[by][bx + 1] === 0;
      var vert = grid[by - 1][bx] === 0 && grid[by + 1][bx] === 0;
      if ((horiz || vert) && rand() < 0.08) grid[by][bx] = 0;
    }
  }
  var start = { x: 1, y: 1 };
  var dist = LD.distances(grid, w, h, start.x, start.y);
  var exit = { x: w - 2, y: h - 2 }, best = -1;
  for (var ey = 1; ey < h - 1; ey++) {
    for (var ex = 1; ex < w - 1; ex++) {
      if (grid[ey][ex] === 0 && dist[ey][ex] > best) {
        best = dist[ey][ex];
        exit = { x: ex, y: ey };
      }
    }
  }
  return { grid: grid, w: w, h: h, start: start, exit: exit, rand: rand };
};

// Breadth-first walking distance from (sx, sy) over floor cells.
// Unreached cells stay -1.
LD.distances = function (grid, w, h, sx, sy) {
  var dist = [];
  for (var y = 0; y < h; y++) {
    var row = [];
    for (var x = 0; x < w; x++) row.push(-1);
    dist.push(row);
  }
  var queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (var head = 0; head < queue.length; head++) {
    var cx = queue[head][0], cy = queue[head][1];
    var step = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var i = 0; i < 4; i++) {
      var nx = cx + step[i][0], ny = cy + step[i][1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (grid[ny][nx] === 1 || dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[cy][cx] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
};

// Shortest floor path from (sx, sy) to (tx, ty), start..target inclusive,
// or an empty array when unreachable. Guards and the compass use this.
LD.pathTo = function (grid, w, h, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [[sx, sy]];
  var dist = LD.distances(grid, w, h, tx, ty);
  if (dist[sy][sx] < 0) return [];
  var path = [[sx, sy]], cx = sx, cy = sy;
  while (cx !== tx || cy !== ty) {
    var step = [[1, 0], [-1, 0], [0, 1], [0, -1]], moved = false;
    for (var i = 0; i < 4; i++) {
      var nx = cx + step[i][0], ny = cy + step[i][1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (dist[ny][nx] === dist[cy][cx] - 1) {
        cx = nx; cy = ny;
        path.push([cx, cy]);
        moved = true;
        break;
      }
    }
    if (!moved) return [];
  }
  return path;
};

// Floor cells with exactly one floor neighbour — the hiding spots.
LD.deadEnds = function (grid, w, h) {
  var ends = [];
  for (var y = 1; y < h - 1; y++) {
    for (var x = 1; x < w - 1; x++) {
      if (grid[y][x] !== 0) continue;
      var n = 0;
      if (grid[y][x - 1] === 0) n++;
      if (grid[y][x + 1] === 0) n++;
      if (grid[y - 1][x] === 0) n++;
      if (grid[y + 1][x] === 0) n++;
      if (n === 1) ends.push({ x: x, y: y });
    }
  }
  return ends;
};
