'use strict';

DB.input = (() => {
  const canvas = document.getElementById('game'),
    pointers = new Map(),
    commands = [],
    keys = new Set();
  let gesture = null,
    skill = 'launch',
    tetherMode = 'grapple',
    lastSwipe = -Infinity,
    lastCornerClick = -Infinity;
  function cancel() {
    if (gesture) DB.diagnostics.record('input:cancel', {
      zone: gesture.zone
    });
    gesture = null;
    lastCornerClick = -Infinity;
    lastSwipe = -Infinity;
    pointers.clear();
    commands.length = 0;
    keys.clear();
    DB.editor?.cancelGesture();
  }
  const distance = p => Math.hypot(p.x - p.sx, p.y - p.sy);
  function command(action, data = {}) {
    commands.push({
      action,
      ...data
    });
    DB.diagnostics.record('input:' + action, data);
  }
  function zones() {
    const p = DB.world.player,
      c = DB.render.camera,
      blob = DB.render.toScreen(p),
      orbit = Math.max(37, p.r * c.scale + 23);
    return {
      blob: {
        ...blob,
        r: p.r * c.scale + 14
      },
      tether: {
        x: blob.x + orbit,
        y: blob.y - orbit * 0.85
      },
      magnetism: {
        x: blob.x - orbit,
        y: blob.y - orbit * 0.85
      }
    };
  }
  function down(e) {
    if (e.button != null && e.button !== 0) return;
    if (DB.app.devOpen || document.getElementById('modal').open) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const p = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      t: performance.now(),
      samples: [],
      held: false,
      rise: false,
      startedWhileSpin: DB.world.player.mode?.id === 'spin',
      slamHandled: false,
      aimMode: DB.value('input.aimMode')
    };
    pointers.set(p.id, p);
    if (p.x > innerWidth - 64 && p.y < 64 && !gesture) {
      p.zone = 'corner';
      gesture = p;
      return;
    }
    if (DB.editor.active) {
      if (gesture?.zone === 'corner') return;
      DB.editor.down(e, pointers);
      return;
    }
    if (DB.app.paused) return;
    if (gesture) return;
    const z = zones(),
      player = DB.world.player;
    if (player.mode?.id === 'tether') p.zone = 'tether-control';else if ((!player.mode || DB.carry.held(player)) && Math.hypot(p.x - z.blob.x, p.y - z.blob.y) <= z.blob.r) p.zone = 'blob';else if (Math.hypot(p.x - z.tether.x, p.y - z.tether.y) < 23 && DB.enabled('tether') && player.mode?.id !== 'tether') p.zone = 'tether';else if (Math.hypot(p.x - z.magnetism.x, p.y - z.magnetism.y) < 23 && DB.enabled('magnetism')) p.zone = 'magnetism';else p.zone = 'off';
    p.inside = p.zone === 'blob';
    p.reentry = p.t;
    p.samples.push({
      x: p.x,
      y: p.y,
      t: p.t
    });
    gesture = p;
    DB.diagnostics.record('pointer:down', {
      zone: p.zone,
      x: p.x,
      y: p.y,
      skill,
      tetherMode
    });
  }
  function downwardSwipe(p) {
    if (!DB.settings.get('slam.swipeDistance')) return false;
    const now = performance.now();
    const recent = p.samples.find(sample => now - sample.t <= DB.value('input.flickTime'));
    const start = now - p.t <= DB.value('slam.swipeTime') ? {
      x: p.sx,
      y: p.sy
    } : recent;
    if (!start) return false;
    const dx = p.x - start.x,
      dy = p.y - start.y;
    const ratio = p.zone === 'corner' ? 2.4 : 1.25;
    return dy >= DB.value('slam.swipeDistance') && dy > Math.abs(dx) * ratio;
  }
  function trySlam(p) {
    if (p.slamHandled || !DB.enabled('slam') || DB.editor.active || DB.app.paused || !downwardSwipe(p) || !DB.surfaceControl.airborne()) return false;
    p.slamHandled = true;
    p.held = true;
    p.rise = true;
    lastSwipe = -Infinity;
    command('slam');
    return true;
  }
  function move(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    const t = performance.now();
    p.samples.push({
      x: p.x,
      y: p.y,
      t
    });
    while (p.samples.length > 2 && t - p.samples[1].t > DB.value('input.flickTime')) p.samples.shift();
    if (p === gesture && trySlam(p)) return;
    if (p.slamHandled || p.zone === 'corner') return;
    if (DB.editor.active) {
      DB.editor.move(e, pointers);
      return;
    }
    if (p !== gesture) return;
    if (p.zone === 'blob' || p.zone === 'tether') {
      const z = zones().blob,
        inside = Math.hypot(p.x - z.x, p.y - z.y) <= z.r;
      if (inside && !p.inside && t - p.reentry > 230) {
        if (p.zone === 'blob') {
          if (!DB.carry.held()) skill = skill === 'launch' ? 'spin' : 'launch';
        } else tetherMode = tetherMode === 'grapple' ? 'rope' : 'grapple';
        p.reentry = t;
        DB.app.toast(p.zone === 'blob' ? skill : tetherMode);
      }
      p.inside = inside;
    }
  }
  function up(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    p.x = e.clientX;
    p.y = e.clientY;
    if (p === gesture) trySlam(p);
    if (p.slamHandled) {
      if (gesture === p) gesture = null;
      return;
    }
    if (p.zone === 'corner') {
      const dx = p.x - p.sx,
        dy = p.y - p.sy,
        t = performance.now();
      if (Math.hypot(dx, dy) < DB.value('input.drag') && t - p.t < 350) {
        if (t - lastCornerClick < 400) {
          gesture = null;
          lastCornerClick = -Infinity;
          DB.app.openDev();
          return;
        }
        lastCornerClick = t;
        gesture = null;
        return;
      }
      lastCornerClick = -Infinity;
      if (Math.hypot(dx, dy) >= 40 && -dx + dy >= 40) {
        if (t - lastSwipe <= 650) {
          gesture = null;
          lastSwipe = -Infinity;
          DB.app.openDev();
          return;
        }
        lastSwipe = t;
        DB.app.toast('Swipe again ↙');
      } else lastSwipe = -Infinity;
      gesture = null;
      return;
    }
    lastSwipe = -Infinity;
    if (DB.editor.active) {
      DB.editor.up(e, pointers);
      return;
    }
    if (p !== gesture) return;
    gesture = null;
    if (DB.app.paused) return;
    DB.diagnostics.record('pointer:up', {
      zone: p.zone,
      x: p.x,
      y: p.y
    });
    if (p.zone === 'blob' || p.zone === 'tether') {
      const blob = zones().blob;
      p.inside = Math.hypot(p.x - blob.x, p.y - blob.y) <= blob.r;
    }
    const elapsed = performance.now() - p.t,
      d = distance(p),
      dir = DB.motion.aim(p).direction;
    if (p.zone === 'tether-control') {
      if (d < DB.value('input.drag')) command('tap');
      return;
    }
    if (p.zone === 'blob') {
      if (DB.carry.held() && DB.enabled('grab') && d > DB.value('input.drag') && !p.inside) command('throw', {
        direction: dir
      });else if (d > DB.value('input.drag') && !p.inside) command(skill, {
        direction: dir,
        distance: d / DB.render.camera.scale
      });else if (!p.held && elapsed >= DB.value('input.hold') && d <= DB.carry.holdSlop()) {
        if (DB.enabled('grab') && !DB.carry.held()) command('grab');
      } else if (!p.held && elapsed < DB.value('input.hold') && d < DB.value('input.drag')) {
        if (DB.surfaceControl.attached() || DB.world.player.grounded || DB.surfaceControl.nearest()) command('tap');else {
          skill = skill === 'launch' ? 'spin' : 'launch';
          DB.app.toast(skill);
        }
      }
    } else if (p.zone === 'tether' && d > DB.value('input.drag') && !p.inside) {
      const playerScreen = DB.render.toScreen(DB.world.player);
      command('tether', {
        direction: DB.geometry.unit(p.x - playerScreen.x, p.y - playerScreen.y),
        tetherMode
      });
    } else if (p.zone === 'off') {
      const first = p.samples[0] || p,
        last = p.samples.at(-1) || p;
      const recent = Math.hypot(last.x - first.x, last.y - first.y),
        quick = performance.now() - first.t <= DB.value('input.flickTime') + 30;
      if (downwardSwipe(p)) {
        DB.app.toast(DB.enabled('slam') ? 'Detach from the surface before slamming' : 'Slam disabled');
        return;
      }
      if (!p.held && !p.rise && (elapsed <= DB.value('input.flickTime') && d >= DB.value('input.flick') || quick && recent >= DB.value('input.flick'))) command('jump', {
        direction: DB.geometry.unit(p.x - p.sx, p.y - p.sy)
      });else if (!p.held && !p.rise && d < DB.value('input.drag')) command('tap');
    }
  }
  canvas.addEventListener('dblclick', e => {
    if (e.clientX > innerWidth - 64 && e.clientY < 64 && !DB.app.devOpen && !document.getElementById('modal').open) {
      e.preventDefault();
      cancel();
      DB.app.openDev();
    }
  });
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => cancel());
  canvas.addEventListener('lostpointercapture', e => {
    if (pointers.has(e.pointerId)) cancel();
  });
  canvas.addEventListener('wheel', e => {
    if (DB.editor.active) {
      e.preventDefault();
      DB.editor.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.001));
    }
  }, {
    passive: false
  });
  addEventListener('blur', () => {
    cancel();
    DB.app?.setPause('focus', true);
  });
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select') || document.getElementById('modal').open) return;
    if (e.key === 'Escape') {
      cancel();
      if (DB.app.devOpen) DB.app.closeDev();else DB.app.togglePause();
      return;
    }
    if (DB.app.devOpen) return;
    if (DB.editor.active) {
      DB.editor.key(e);
      return;
    }
    if (DB.app.paused) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
      e.preventDefault();
      keys.add(e.key);
      if (e.key === ' ' && !e.repeat) command('jump', {
        direction: {
          x: 0,
          y: -1
        }
      });
    }
    if (DB.editor.active) DB.editor.key(e);
  });
  addEventListener('keyup', e => keys.delete(e.key));
  function frame() {
    const p = gesture,
      t = performance.now();
    let x = 0,
      y = 0,
      magnet = null;
    if (p && (p.zone === 'off' || p.zone === 'tether-control') && !p.slamHandled) {
      x = DB.clamp((p.x - p.sx) / DB.value('input.ref'), -1, 1);
      y = DB.clamp((p.y - p.sy) / DB.value('input.ref'), -1, 1);
      if (p.zone === 'off' && !p.startedWhileSpin && !p.held && !p.rise && t - p.t >= DB.value('input.hold') && distance(p) < DB.value('input.drag')) {
        p.held = true;
        command('hover');
      }
      if (p.zone === 'off' && !p.startedWhileSpin && !p.rise && !DB.world.player.grounded && p.y - p.sy < -55 && Math.abs(p.y - p.sy) > Math.abs(p.x - p.sx) * 1.25 && t - p.t > DB.value('input.flickTime')) {
        p.rise = true;
        command('rise');
      }
    }
    if (p?.zone === 'blob' && !p.slamHandled && !p.held && distance(p) <= DB.carry.holdSlop() && t - p.t >= DB.value('input.hold')) {
      p.held = true;
      if (DB.enabled('grab') && !DB.carry.held()) command('grab');
    }
    if (p?.zone === 'magnetism' && !p.slamHandled) magnet = {
      x: DB.clamp((p.x - p.sx) / 150, -1, 1),
      y: DB.clamp((p.y - p.sy) / 150, -1, 1)
    };
    x += Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    y += Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'));
    return {
      x: DB.clamp(x, -1, 1),
      y: DB.clamp(y, -1, 1),
      down: !!p || keys.size > 0,
      magnet,
      spinFree: !!p && p.startedWhileSpin && p.zone !== 'corner' && !p.slamHandled,
      commands: commands.splice(0)
    };
  }
  function aimDirection() {
    const p = gesture;
    if (p?.zone === 'blob' && distance(p) > 10) return DB.motion.aim(p).direction;
    return {
      x: DB.world.player.facing || 1,
      y: -0.2
    };
  }
  return {
    cancel,
    frame,
    zones,
    aimDirection,
    get gesture() {
      return gesture;
    },
    get skill() {
      return skill;
    },
    get tetherMode() {
      return tetherMode;
    }
  };
})();
