// Lantern Deep — keyboard and mouse.
// WASD/arrows walk, Shift dashes, Space chalks, Q pulses the compass.
// A mouse click plants a waypoint flag on a corridor; clicking close to
// the keeper instead toggles a chalk mark there. Input only records
// intent — LD.update decides what the intent does to the world.
'use strict';
var LD = window.LD || (window.LD = {});

LD.input = { x: 0, y: 0, dash: false, keys: {} };

LD.bindInput = function (canvas, state, actions) {
  var held = LD.input.keys;
  function refresh() {
    LD.input.x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    LD.input.y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    LD.input.dash = !!held.dash;
  }
  var keyMap = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ShiftLeft: 'dash', ShiftRight: 'dash'
  };
  window.addEventListener('keydown', function (ev) {
    LD.audio.wake();
    if (keyMap[ev.code]) {
      held[keyMap[ev.code]] = true;
      refresh();
      ev.preventDefault();
      return;
    }
    if (ev.code === 'Space' || ev.code === 'KeyC') {
      ev.preventDefault();
      if (!ev.repeat) actions.chalk();
    } else if (ev.code === 'KeyQ') {
      if (!ev.repeat) actions.pulse();
    } else if (ev.code === 'KeyM') {
      LD.audio.muted = !LD.audio.muted;
      LD.say(state, LD.audio.muted ? 'Sound off.' : 'Sound on.');
    } else if (ev.code === 'KeyR') {
      if (!ev.repeat) actions.restart();
    } else if (ev.code === 'Enter') {
      if (!ev.repeat) actions.advance();
    }
  });
  window.addEventListener('keyup', function (ev) {
    if (keyMap[ev.code]) {
      held[keyMap[ev.code]] = false;
      refresh();
    }
  });
  window.addEventListener('blur', function () {
    Object.keys(held).forEach(function (k) { held[k] = false; });
    refresh();
  });

  canvas.addEventListener('pointerdown', function (ev) {
    LD.audio.wake();
    var rect = canvas.getBoundingClientRect();
    var px = (ev.clientX - rect.left) * (canvas.width / rect.width);
    var py = (ev.clientY - rect.top) * (canvas.height / rect.height);
    if (state.mode !== 'play') { actions.advance(); return; }
    if (px >= LD.VIEW_W) return;
    var cellX = Math.floor(LD.camera.x + px / LD.TILE);
    var cellY = Math.floor(LD.camera.y + py / LD.TILE);
    var m = state.maze;
    if (!m || cellX < 0 || cellY < 0 || cellX >= m.w || cellY >= m.h) return;
    var nearKeeper = Math.hypot(cellX + 0.5 - state.player.x, cellY + 0.5 - state.player.y) < 1.8;
    if (nearKeeper) {
      LD.toggleChalk(state, cellX, cellY);
      return;
    }
    if (m.grid[cellY][cellX] === 1) {
      LD.say(state, 'That is solid stone. Click a corridor for a waypoint.');
      return;
    }
    state.waypoint = { x: cellX, y: cellY };
    LD.audio.chalk();
    LD.say(state, 'Waypoint flag planted. It shows on the map.');
  });
};
