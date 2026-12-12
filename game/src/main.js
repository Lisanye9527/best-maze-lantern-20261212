// Lantern Deep — boot, main loop and deterministic demo scenes.
// Normal play starts on the title card over a live level 1. The
// ?shot=1..4 scenes freeze a seeded run mid-exploration (map partly
// lit, counters running, beacon in sight) so screenshots are honest
// renders of this exact code, reproducible byte for byte in spirit.
'use strict';
var LD = window.LD || (window.LD = {});

(function boot() {
  var canvas = document.getElementById('cv');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  var shot = parseInt(params.get('shot') || '0', 10);
  var state = LD.newRun(shot ? 20261212 : undefined);
  LD.state = state;

  function advance() {
    if (state.shotMode) return;
    if (state.mode === 'title') {
      LD.startLevel(state, 1);
    } else if (state.mode === 'clear') {
      LD.startLevel(state, state.level + 1);
    } else if (state.mode === 'dark') {
      LD.startLevel(state, state.level);
    }
  }

  // Walk the keeper along the true solution so the demo scenes show a
  // believable explored trail, chalked dead ends and a planted flag.
  function stageShot(level, fraction, setup) {
    LD.startLevel(state, level);
    state.shotMode = true;
    var m = state.maze;
    var solution = LD.pathTo(m.grid, m.w, m.h, m.start.x, m.start.y, m.exit.x, m.exit.y);
    var upto = Math.max(2, Math.floor(solution.length * fraction));
    for (var i = 0; i < upto; i++) {
      state.player.x = solution[i][0] + 0.5;
      state.player.y = solution[i][1] + 0.5;
      LD.reveal(state);
    }
    // Chalk a few explored dead ends, like a careful keeper would.
    var chalked = 0;
    var itemCells = {};
    state.items.forEach(function (it) { itemCells[LD.key(it.x, it.y)] = true; });
    LD.deadEnds(m.grid, m.w, m.h).forEach(function (end) {
      if (chalked < 4 && state.explored[LD.key(end.x, end.y)] &&
          !itemCells[LD.key(end.x, end.y)] &&
          !(end.x === m.exit.x && end.y === m.exit.y)) {
        state.chalk[LD.key(end.x, end.y)] = true;
        chalked++;
      }
    });
    var ahead = solution[Math.min(solution.length - 1, upto + 6)];
    state.waypoint = { x: ahead[0], y: ahead[1] };
    state.steps = upto + 14;
    state.elapsed = upto * 1.35 + 9;
    state.animT = 2.4;
    state.messageT = 99;
    if (setup) setup(solution, upto);
    LD.reveal(state);
  }

  if (shot === 1) {
    stageShot(1, 0.62, function () {
      state.gems = 3;
      state.oil = 71;
      LD.say(state, 'The green beacon marks the way out — sealed until the key is found.');
      state.messageT = 99;
    });
  } else if (shot === 2) {
    stageShot(2, 0.55, function (solution, upto) {
      state.keysHeld = 1;
      state.gems = 5;
      state.oil = 88;
      state.pulse = 2.1;
      var g = solution[Math.min(solution.length - 1, upto + 4)];
      if (state.guards[0]) {
        state.guards[0].x = g[0] + 0.5;
        state.guards[0].y = g[1] + 0.5;
        state.guards[0].chasing = true;
        state.explored[LD.key(g[0], g[1])] = true;
      }
      LD.say(state, 'Compass pulse! Keys and the way out flare on the map — and a wraith has your scent.');
      state.messageT = 99;
    });
  } else if (shot === 3) {
    stageShot(4, 0.58, function (solution, upto) {
      state.keysHeld = 2;
      state.gems = 9;
      state.oil = 57;
      [3, 7].forEach(function (off, i) {
        var cell = solution[Math.min(solution.length - 1, upto + off)];
        if (state.guards[i]) {
          state.guards[i].x = cell[0] + 0.5;
          state.guards[i].y = cell[1] + 0.5;
          state.guards[i].chasing = i === 0;
          state.explored[LD.key(cell[0], cell[1])] = true;
        }
      });
      LD.say(state, 'Level 4: spike traps, three wraiths, and oil that will not wait.');
      state.messageT = 99;
    });
  } else if (shot === 4) {
    stageShot(2, 0.97, function () {
      state.keysHeld = state.keysNeed;
      state.gems = 7;
      state.oil = 44;
      state.mode = 'clear';
      state.grade = 'A — Sure-footed';
      state.clearStats = {
        level: 2, time: state.elapsed, steps: state.steps,
        gems: 7, oilLeft: 44, grade: state.grade
      };
      LD.say(state, 'Out before the oil died. The deep keeps score.');
      state.messageT = 99;
    });
  } else {
    LD.startLevel(state, 1);
    state.mode = 'title';
  }

  LD.bindInput(canvas, state, {
    chalk: function () {
      if (state.mode === 'play' && !state.shotMode) {
        LD.toggleChalk(state, Math.floor(state.player.x), Math.floor(state.player.y));
      }
    },
    pulse: function () { if (!state.shotMode) LD.compassPulse(state); },
    restart: function () {
      if (!state.shotMode && state.mode === 'play') LD.startLevel(state, state.level);
    },
    advance: advance
  });

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.shotMode) LD.update(state, dt, LD.input);
    LD.render(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
