'use strict';

DB.input = (() => {
  const canvas = document.getElementById('game'),
    pointers = new Map(),
    keys = new Set(),
    commands = [];
  let gesture = null,
    light = null,
    skill = 'launch',
    tetherMode = 'grapple',
    pendingLight = null,
    lastSwipe = -Infinity,
    lastTap = -Infinity,
    blast = false,
    mouse = {
      x: 0,
      y: 0
    };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const travel = p => Math.hypot(p.x - p.sx, p.y - p.sy);
  const blocked = () => DB.app.devOpen || document.getElementById('modal').open;
  function command(action, data = {}) {
    commands.push({
      action,
      ...data
    });
    DB.diagnostics.record('input:' + action, data);
  }
  function cancel() {
    gesture = light = pendingLight = null;
    lastSwipe = lastTap = -Infinity;
    blast = false;
    pointers.clear();
    keys.clear();
    commands.length = 0;
    DB.editor?.cancelGesture();
  }
  const fine = matchMedia('(pointer: fine)');
  let desktop = fine.matches && !navigator.maxTouchPoints;
  const limits = { band: 40, arm: 18, travel: 14 };
  function zoneAt(pt, b = zones().blob) {
    if (DB.expedition.squeezed) return 'off';
    if (DB.world.player.mode?.id === 'tether') return 'release';
    const d = dist(pt,b);
    return d <= b.r ? 'blob' : d < b.outer && DB.enabled('tether') ? 'tether' : 'off';
  }
  function zones() {
    const p = DB.world.player,
      b = DB.render.toScreen(p);
    const core = Math.max(27,p.r * DB.render.camera.scale + 10);
    const extent = core + limits.band;
    const ratio = DB.clamp(.32 * Math.min(innerWidth, innerHeight) / extent, 1, 2);
    return {blob:{...b, r:core*ratio, outer:extent*ratio}};
  }
  function aimLight(p, time) {
    const b = zones().blob;
    const moved = travel(p) >= DB.value('input.drag');
    if (!p.kind) {
      if (time-p.t >= DB.combat.light.holdMs) p.kind = 'focus';
      else if (moved) p.kind = 'pulse';
    }
    if (moved && !p.keyboard) p.dir = DB.geometry.unit(p.x-p.sx,p.y-p.sy);
    else if (!p.dir || p.keyboard) {
      p.dir = dist(b,p) > 2 ? DB.geometry.unit(p.x-b.x,p.y-b.y) : {x:DB.world.player.facing||1,y:0};
    }
    return {mode:p.kind, d:p.dir};
  }
  function finishLight(p, time) {
    const a = aimLight(p,time);
    if (!p.kind && p.chord && !p.chord.consumed && p.chord.peak < DB.value('input.drag')) {
      p.chord.consumed = true;
      blast = true;
    } else if (!p.sent || !p.kind) pendingLight = {mode:p.kind || 'pulse', d:a.d};
    light = null;
  }
  function down(e) {
    if (blocked() || ![0, 2].includes(e.button)) return;
    e.preventDefault();
    const p = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      t: e.timeStamp,
      peak: 0,
      armed: false,
      aimMode: DB.value('input.aimMode')
    };
    desktop = e.pointerType === 'mouse';
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      if (err.name !== 'NotFoundError' && err.name !== 'InvalidStateError') throw err;
      DB.diagnostics.record('input:capture-expired', {type:e.pointerType});
      return;
    }
    pointers.set(p.id, p);
    if (!gesture && e.button === 0 && p.x > innerWidth - 64 && p.y < 64) {
      p.zone = 'corner';
      gesture = p;
      return;
    }
    if (DB.editor.active) {
      DB.editor.down(e, pointers);
      return;
    }
    if (DB.app.paused || gesture?.zone === 'corner') return;
    if (e.button === 2 || gesture) {
      if (light || DB.expedition.squeezed) return;
      light = p;
      p.zone = 'light';
      if (gesture && e.pointerType === 'touch' && p.t-gesture.t < 95) p.chord = gesture;
      aimLight(p,p.t);
      if (gesture) gesture.paired = true;
      return;
    }
    p.zone = zoneAt(p);
    p.startedWhileSpin = DB.world.player.mode?.id === 'spin';
    p.inside = p.zone === 'blob';
    p.paired = !!light;
    gesture = p;
  }
  function track(p, e) {
    p.x = e.clientX;
    p.y = e.clientY;
    p.peak = Math.max(p.peak, travel(p));
    if (p === light) {
      aimLight(p,e.timeStamp);
    } else if (p === gesture && ['blob', 'tether'].includes(p.zone)) {
      const b = zones().blob,
        d = dist(b, p);
      if (d > b.r + limits.arm && travel(p) > limits.travel) p.armed = true;
      p.inside = d <= b.r;
      if (p.armed && p.inside) {
        if (p.zone === 'tether') tetherMode = tetherMode === 'rope' ? 'grapple' : 'rope';else if (!DB.carry.held()) skill = skill === 'spin' ? 'launch' : 'spin';
        p.armed = false;
        p.returned = true;
      }
    }
  }
  function move(e) {
    if (e.pointerType !== 'mouse' || fine.matches) desktop = e.pointerType === 'mouse';
    mouse = {
      x: e.clientX,
      y: e.clientY
    };
    const p = pointers.get(e.pointerId);
    if (light?.keyboard) {Object.assign(light,mouse); aimLight(light,e.timeStamp);}
    if (!p) return;
    track(p, e);
    if (DB.editor.active && p.zone !== 'corner') DB.editor.move(e, pointers);
  }
  function up(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    track(p, e);
    pointers.delete(p.id);
    const t = e.timeStamp,
      elapsed = t - p.t,
      dx = p.x - p.sx,
      dy = p.y - p.sy,
      d = travel(p),
      tap = p.peak < DB.value('input.drag');
    if (p === light) {
      if (!DB.expedition.squeezed) finishLight(p,e.timeStamp);
      else light = null;
      return;
    }
    if (p.zone === 'corner') {
      gesture = null;
      if (tap && elapsed < 350) {
        if (t - lastTap < 420) DB.app.openDev();else lastTap = t;
      } else if (d >= 40 && -dx + dy >= 40) {
        if (t - lastSwipe <= 650) DB.app.openDev();else lastSwipe = t;
      }
      return;
    }
    if (DB.editor.active) {
      DB.editor.up(e, pointers);
      return;
    }
    if (p !== gesture) return;
    gesture = null;
    if (DB.app.paused || DB.expedition.squeezed || p.consumed) return;
    if (p.zone === 'release') {
      if (tap) command('tap');
      return;
    }
    if (p.zone === 'blob' || p.zone === 'tether') {
      if (tap && !p.paired && !p.returned && p.zone === 'blob') command('interact');else if (!tap && !p.inside) {
        const b = zones().blob;
        if (p.zone === 'tether') command('tether', {
          direction: DB.geometry.unit(p.x - b.x, p.y - b.y),
          tetherMode
        });else command(DB.carry.held() ? 'throw' : skill, DB.motion.aim(p));
      }
      return;
    }
    if (p.startedWhileSpin || p.rise || p.hover) return;
    if (dy >= DB.value('slam.swipeDistance') && dy > Math.abs(dx) * 1.25 && elapsed <= DB.value('slam.swipeTime')) {
      if (DB.world.player.grounded) command('slap');else if (DB.surfaceControl.airborne()) command('slam');
    } else if (elapsed <= DB.value('input.flickTime') && d >= DB.value('input.flick')) {
      if (Math.abs(dx) > Math.abs(dy) * 1.35) command('burst', {
        sign: Math.sign(dx)
      });else if (dy < 0) command('jump', {
        direction: DB.geometry.unit(dx, dy)
      });
    } else if (tap && !p.paired && !DB.world.player.grounded) command('tap');
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointermove', move);
  function interrupted(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (DB.editor.active) return cancel();
    pointers.delete(p.id);
    if (p === gesture) gesture = null;
    if (p === light) light = null;
  }
  canvas.addEventListener('pointercancel', interrupted);
  canvas.addEventListener('lostpointercapture', interrupted);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    if (DB.editor.active) {
      e.preventDefault();
      DB.editor.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .001));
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
    if (document.getElementById('atlas').open) {
      if (e.key.toLowerCase() === 'm' && !e.repeat) DB.atlas.toggle();
      return;
    }
    if (e.key === 'Escape') {
      cancel();
      if (DB.app.devOpen) DB.app.closeDev();else if (DB.editor.active) DB.editor.toggle();else DB.atlas.toggle();
      return;
    }
    if (DB.app.devOpen) return;
    if (DB.editor.active) {
      DB.editor.key(e);
      return;
    }
    const k = e.key.toLowerCase();
    desktop = true;
    if (k === 'v' && !e.repeat && !e.ctrlKey && !e.metaKey) {
      DB.settings.get('view.guides').set(!DB.value('view.guides'));
      return;
    }
    if (k === 'm' && !e.repeat) {
      DB.atlas.toggle();
      return;
    }
    if (DB.app.paused) return;
    if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
    keys.add(k);
    if (e.repeat || DB.expedition.squeezed) return;
    const p = DB.world.player,
      b = zones().blob,
      dir = DB.geometry.unit(mouse.x - b.x, mouse.y - b.y);
    if (k === ' ') command('jump', {
      direction: {
        x: 0,
        y: -1
      }
    });
    if (k === 'e') command(p.mode?.id === 'tether' ? 'tap' : 'interact');
    if (k === 'q') skill = skill === 'launch' ? 'spin' : 'launch';
    if (k === 'f' && !light) {
      light = {...mouse, sx:mouse.x, sy:mouse.y, t:e.timeStamp, keyboard:true, zone:'light'};
      aimLight(light,e.timeStamp);
    }
    if (k === 'x') blast = true;
    if (k === 'shift') command('burst', {
      sign: keys.has('a') || keys.has('arrowleft') ? -1 : keys.has('d') || keys.has('arrowright') ? 1 : p.facing
    });
    if (k === 's' || k === 'arrowdown') command(p.grounded ? 'slap' : 'slam');
    if (k === 'b') command('rise', {
      direction: dir
    });
    if (k === 'h') command('hover');
    if (k === 't' || k === 'g') command(p.mode?.id === 'tether' ? 'tap' : 'tether', {
      direction: dir,
      tetherMode: k === 't' ? 'rope' : 'grapple'
    });
  });
  addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === 'f' && light?.keyboard) finishLight(light,e.timeStamp);
  });
  function frame() {
    const p = gesture,
      t = performance.now(),
      ref = DB.value('input.ref'),
      v = DB.value('input.drag');
    let x = 0,
      y = 0,
      aim = null;
    if (p && (p.zone === 'off' || p.zone === 'release')) {
      if (travel(p) > v) {
        x = (p.x - p.sx) / ref;
        y = (p.y - p.sy) / ref;
      }
      const body = DB.world.player;
      if (p.zone === 'off' && !p.startedWhileSpin && !DB.expedition.squeezed && DB.surfaceControl.airborne() && !body.mode) {
        if (!p.rise && !p.hover && y < -.53 && Math.abs(y) > Math.abs(x) * 1.3 && t - p.t > DB.value('input.flickTime') + 40) {
          p.rise = true;
          command('rise', {
            direction: DB.geometry.unit(x, y)
          });
        }
        if (!p.paired && !p.rise && !p.hover && t - p.t >= DB.value('input.hold') && p.peak < v) {
          p.hover = true;
          command('hover');
        }
      }
    }
    x += Number(keys.has('arrowright') || keys.has('d')) - Number(keys.has('arrowleft') || keys.has('a'));
    y += Number(keys.has('arrowdown') || keys.has('s')) - Number(keys.has('arrowup') || keys.has('w'));
    if (pendingLight) {
      aim = pendingLight;
      pendingLight = null;
    } else if (light) {
      const candidate = aimLight(light,t);
      if (candidate.mode) {
        aim = candidate;
        light.sent = true;
      }
    }
    const result = {
      x: DB.clamp(x, -1, 1),
      y: DB.clamp(y, -1, 1),
      down: !!p || keys.has('h'),
      light: aim,
      blast,
      spinFree: !!p?.startedWhileSpin && p.zone !== 'corner',
      commands: commands.splice(0)
    };
    blast = false;
    return result;
  }
  return {
    frame,
    cancel,
    zones, zoneAt, limits,
    get guide() { return {desktop, mouse, light, keys}; },
    blockLight() {
      light = pendingLight = null;
      blast = false;
      keys.delete('f');
      if (gesture) gesture.consumed = true;
    },
    aimDirection: () => gesture?.zone === 'blob' && travel(gesture) > 10 ? DB.motion.aim(gesture).direction : {
      x: DB.world.player.facing || 1,
      y: -.2
    },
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
