'use strict';

DB.expedition = (() => {
  const G = DB.geometry,
    key = 'dream-blob.wreck.1';
  const defaults = () => ({
    room: 'wake',
    seen: [],
    flags: {},
    fallen: [],
    orbs: {},
    broken: [],
    memories: [],
    arrival: null,
    complete: false
  });
  let save = defaults(),
    bolts = [],
    actors = [],
    shots = [],
    rings = [],
    lights = [],
    beam = null,
    fade = 0,
    clock = 0,
    fire = 0,
    blast = 0,
    grip = null,
    focus = 0,
    transition = null,
    locked = null,
    flash = 0,
    entry = null,
    invulnerable = 0,
    burst = 0;
  const level = () => DB.world.definition,
    player = () => DB.world.player;
  const active = () => level()?.stage === 'drift' && !!DB.wreck.get(level().id);
  const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const visible = (a, b) => !G.ray(a, G.unit(b.x - a.x, b.y - a.y), DB.world.shapes(), Math.max(0, range(a, b) - 3));
  function write() {
    try {
      localStorage.setItem(key, JSON.stringify(save));
    } catch {}
  }
  function validateProgress(data) {
    if (!data || !DB.wreck.get(data.room) || !['seen', 'fallen', 'memories', 'broken'].every(k => Array.isArray(data[k]) && data[k].every(s => typeof s === 'string')) || !data.flags || typeof data.flags !== 'object' || !data.orbs || typeof data.orbs !== 'object') throw Error('Invalid exploration data');
    if (data.arrival && ![data.arrival.x, data.arrival.y].every(Number.isFinite)) throw Error('Invalid room entrance');
    for (const items of Object.values(data.orbs)) if (!Array.isArray(items) || items.some(i => !i || ![i.x, i.y].every(Number.isFinite))) throw Error('Invalid saved objects');
    return data;
  }
  function loadProgress(data) {
    save = DB.clone(validateProgress(data));
  }
  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data) loadProgress(data);
    } catch {}
  }
  restore();
  function remember() {
    if (!active() || DB.editor.active) return;
    const r = level();
    save.orbs[r.id] = DB.world.items.filter(i => i.kind === 'orb').map(({
      id,
      x,
      y
    }) => ({
      id,
      x,
      y
    }));
    for (const i of DB.world.items) if (i.material === 'breakable' && i.broken && !save.broken.includes(i.id)) save.broken.push(i.id);
    write();
  }
  addEventListener('pagehide', remember);
  const unlocked = d => d.to === 'heart' ? ['seed', 'sun', 'root'].every(k => save.flags[k]) : d.to === 'beyond' ? save.flags.hush : true;
  const ring = (a, r, color, duration = .36) => rings.push({
    x: a.x,
    y: a.y,
    r,
    color,
    age: 0,
    duration
  });
  const glow = (a, r, life = 4) => lights.push({
    x: a.x,
    y: a.y,
    r,
    life,
    total: life
  });
  function reset() {
    shots = [];
    bolts = [];
    lights = [];
    rings = [];
    actors = [];
    beam = null;
    grip = null;
    locked = null;
    transition = null;
    focus = fire = blast = clock = flash = burst = 0;
    invulnerable = 1;
    fade = .38;
    if (!active()) return;
    const r = level();
    actors = (r.life || []).filter(a => !save.fallen.includes(a.id)).map(a => ({
      ...a,
      home: a.x,
      base: a.y,
      hp: a.boss ? 8 : a.type === 'wisp' ? 3 : 1,
      exposed: 0,
      hurt: 0,
      wait: 0
    }));
    for (const i of DB.world.items) {
      if (i.kind === 'orb') {
        const saved = save.orbs[r.id]?.find(o => o.id === i.id);
        if (saved) Object.assign(i, saved);
      }
      if (i.material === 'breakable' && save.broken.includes(i.id) || i.shutter && save.flags[i.shutter]) i.broken = true;
    }
    if (!save.seen.includes(r.id)) save.seen.push(r.id);
    save.room = r.id;
    save.arrival = entry || r.spawn;
    write();
  }
  DB.events.on('world:loaded', () => {
    entry = null;
    reset();
  });
  DB.events.on('player:respawn', reset);
  function go(id, from, position) {
    const room = DB.wreck.get(id);
    if (!room) return;
    const door = room.doors.find(d => d.to === from);
    let spawn = position || room.spawn;
    if (door) spawn = {
      x: door.x - (Math.abs(door.dir) === 1 ? door.dir * 76 : 0),
      y: door.y - DB.value('physics.radius') - 2
    };
    DB.world.load({
      ...room,
      spawn: {
        ...spawn
      }
    });
    entry = spawn;
    DB.render.updateCamera();
  }
  function start() {
    go(save.room, null, save.arrival);
  }
  function fresh() {
    save = defaults();
    write();
    go('wake');
  }
  function enter(d) {
    if (locked?.d === d && locked.until > clock && !unlocked(d)) return;
    if (!unlocked(d)) {
      locked = {
        d,
        until: clock + 1.3
      };
      ring({
        x: d.x,
        y: d.y - 50
      }, 68, '#ffaa69');
      return;
    }
    transition = d;
  }
  function context() {
    const p = player();
    if (grip) return true;
    if (p.held) {
      DB.carry.drop();
      return true;
    }
    const o = DB.carry.nearest();
    if (o && visible(p, o)) {
      DB.carry.grab();
      return true;
    }
    if (!active()) return false;
    const target = actors.find(a => ['keeper', 'bot', 'memory'].includes(a.type) && range(a, p) < 91 && visible(p, a));
    if (target) {
      if (target.type === 'keeper') power('seed', target);
      if (target.type === 'bot') {
        target.friendly = !target.friendly;
        if (target.friendly && level().id === 'mill') power('mill-drive', target);
        save.flags[target.id] = target.friendly;
        ring(target, 78, '#86f1cc');
      }
      if (target.type === 'memory') {
        if (!save.memories.includes(target.id)) save.memories.push(target.id);
        target.vision = clock + 5;
        glow(target, 280, 5);
        ring(target, 230, '#fdd990', 1);
      }
      write();
      return true;
    }
    const door = level().doors.find(d => Math.hypot(p.x - d.x, p.y - d.y + 35) < 83);
    if (!door) return false;
    enter(door);
    return true;
  }
  function power(id, a) {
    if (save.flags[id]) return;
    save.flags[id] = true;
    for (const i of DB.world.items) if (i.shutter === id) {
      i.broken = true;
      ring({
        x: i.x,
        y: level().floor - 58
      }, 119, '#ffe096');
    }
    glow(a, 340, 3);
    ring(a, 300, '#ffe39f', .9);
    DB.diagnostics.record('wreck:restored', {
      id
    });
    write();
  }
  function harm(a, kind) {
    if (a.dead || a.hurt > 0) return;
    if (a.type === 'lens' && kind === 'light') {
      power('sun', a);
      return;
    }
    if (a.type === 'tainted' && kind === 'light') {
      a.exposed = 6;
      ring(a, 34, '#ffc488');
      return;
    }
    if (!(a.type === 'wisp' && kind === 'light' || (a.type === 'crawler' || a.type === 'tainted' && a.exposed > 0) && kind === 'impact')) return;
    a.hp--;
    a.hurt = .21;
    ring(a, 47, kind === 'impact' ? '#ff9988' : '#ffeabd');
    if (a.hp <= 0) {
      a.dead = true;
      if (a.key) power(a.key, a);
      if (!save.fallen.includes(a.id)) save.fallen.push(a.id);
      write();
    }
  }
  function area(a, r, kind) {
    for (const enemy of actors) if (range(enemy, a) < r && visible(a, enemy)) harm(enemy, kind);
  }
  function explode(origin, combo = false) {
    const r = combo ? 285 : 190;
    ring(origin, r, '#fff3ba', .53);
    glow(origin, r * 1.45, .7);
    area(origin, r, 'light');
  }
  DB.events.on('slam:impact', impact => {
    const p = player();
    if (p.sunfall) {
      explode(p, true);
      p.sunfall = false;
    }
    area(p, impact.radius, 'impact');
  });
  function movement(command) {
    const p = player();
    if (command.action === 'interact') return context();
    if (command.action === 'burst' && DB.enabled('burst') && burst <= 0) {
      const n = p.contacts[0]?.normal || {
        x: 0,
        y: 0
      };
      const s = command.sign;
      if (n.x * s < -.6) return true;
      DB.mechanicsController.end('burst');
      DB.surfaceControl.release(p, 'burst');
      p.detach = .19;
      p.contacts = [];
      p.manualDetach = false;
      p.grounded = false;
      p.vx = s * 690;
      p.vy = n.y * 235 - 50;
      burst = .42;
      p.burstUntil = DB.world.time + .24;
      ring(p, 50, '#99dfdc');
      return true;
    }
    if (command.action === 'slap' && p.grounded && DB.enabled('slap')) {
      ring(p, 98, '#ffa67f');
      area(p, 98, 'impact');
      p.splash = {
        started: DB.world.time,
        duration: .21
      };
      for (const o of DB.world.items) if (o.kind === 'orb' && range(o, p) < 110) {
        o.vx = Math.sign(o.x - p.x || 1) * 310;
        o.vy = -150;
      }
      return true;
    }
    return false;
  }
  function squeeze(input, dt) {
    const p = player(),
      r = level();
    if (!grip && DB.enabled('squeeze') && Math.abs(input.x) > .13 && !p.held && active()) {
      const s = Math.sign(input.x);
      const tunnel = DB.world.shapes().find(i => i.pinch && Math.abs(p.y - (r.floor - p.r)) < 15 && Math.abs(p.x - (i.x - s * (i.w / 2 + p.r))) < 9);
      if (tunnel) {
        DB.mechanicsController.end('squeeze');
        DB.surfaceControl.release(p, 'squeeze');
        grip = {
          left: tunnel.x - tunnel.w / 2 - p.r,
          right: tunnel.x + tunnel.w / 2 + p.r
        };
        p.sunfall = false;
        p.splash = null;
        p.burstUntil = 0;
        p.contacts = [];
        p.grounded = false;
        beam = null;
        focus = 0;
        DB.input.blockLight();
      }
    }
    if (!grip) return false;
    p.vx = p.vy = 0;
    p.x = DB.clamp(p.x + input.x * 160 * dt, grip.left, grip.right);
    p.y = r.floor - 10;
    if (p.x === grip.left || p.x === grip.right) {
      const expanded = {
        x: p.x,
        y: r.floor - p.r,
        r: p.r
      };
      if (!DB.world.shapes().some(o => G.contact(expanded, o)?.depth > .5)) {
        p.y = expanded.y;
        grip = null;
        p.grounded = true;
      }
    }
    return true;
  }
  function light(input, dt) {
    const p = player(),
      l = input.light;
    beam = null;
    if (grip || !DB.enabled('light')) {
      focus = 0;
      return;
    }
    if (input.blast && blast <= 0) {
      if (p.mode?.id === 'slam') p.sunfall = true;else {
        explode(p);
        bolts = bolts.filter(b => range(p, b) > 190);
      }
      blast = .85;
    }
    if (!l) {
      focus = 0;
      return;
    }
    if (l.mode === 'pulse') {
      focus = 0;
      if (fire <= 0) {
        shots.push({
          x: p.x,
          y: p.y,
          d: l.d,
          left: 540,
          wait: p.mode?.id === 'hover' ? .34 : 0
        });
        fire = .25;
      }
    } else {
      focus += dt;
      if (focus > 3.1) focus = 0;
      const hit = G.ray(p, l.d, DB.world.shapes(), 690);
      beam = {
        x: p.x,
        y: p.y,
        d: l.d,
        len: hit?.distance ?? 690,
        charge: Math.min(1, focus / .47),
        spin: p.mode?.id === 'spin'
      };
      if (beam.charge === 1) {
        for (const a of actors) {
          const dx = a.x - p.x,
            dy = a.y - p.y,
            u = dx * l.d.x + dy * l.d.y;
          if (u > 0 && u < beam.len && Math.abs(dx * l.d.y - dy * l.d.x) < 27) harm(a, 'light');
        }
        if (beam.spin) area(p, 90, 'light');
      }
    }
  }
  function wound(source) {
    if (grip || invulnerable > 0) return false;
    const p = player();
    invulnerable = 1.45;
    flash = .4;
    p.wounds = (p.wounds || 0) + 1;
    DB.mechanicsController.end('hit');
    DB.surfaceControl.release(p, 'hit', true);
    p.vx = Math.sign(p.x - source.x || 1) * 400;
    p.vy = -254;
    if (p.wounds >= 3) {
      DB.world.respawn();
      return true;
    }
    return false;
  }
  function tick(input, dt) {
    const p = player();
    clock += dt;
    fade = Math.max(0, fade - dt);
    fire -= dt;
    blast -= dt;
    burst -= dt;
    flash -= dt;
    invulnerable -= dt;
    if (p.mode?.id !== 'slam') p.sunfall = false;
    light(input, dt);
    for (const s of shots) {
      if (s.wait > 0) {
        s.wait -= dt;
        continue;
      }
      const len = dt * 850,
        hit = G.ray(s, s.d, DB.world.shapes(), len);
      s.x += s.d.x * (hit?.distance ?? len);
      s.y += s.d.y * (hit?.distance ?? len);
      s.left -= len;
      const target = actors.find(a => !a.dead && ['lens', 'tainted', 'wisp'].includes(a.type) && range(a, s) < 28 && visible(s, a));
      if (target) {
        harm(target, 'light');
        s.left = 0;
      }
      if (hit || s.left <= 0) {
        glow(s, hit ? 195 : 82, hit ? 4.5 : .32);
        ring(s, 30, '#fff3bd');
        s.left = 0;
      }
    }
    shots = shots.filter(s => s.left > 0);
    lights = lights.filter(l => (l.life -= dt) > 0);
    rings = rings.filter(w => (w.age += dt) < w.duration);
    if (!active()) return;
    for (const b of bolts) {
      b.x += b.d.x * dt * 220;
      b.y += b.d.y * dt * 220;
      b.life -= dt;
      if (DB.world.shapes().some(i => G.contact({
        ...b,
        r: 7
      }, i)) || lights.some(l => range(b, l) < l.r * .34) || shots.some(s => range(b, s) < 22)) {
        b.life = 0;
        ring(b, 29, '#ffb6c7');
        continue;
      }
      if (range(b, p) < p.r + 8) {
        b.life = 0;
        if (wound(b)) return;
      }
    }
    bolts = bolts.filter(b => b.life > 0);
    for (const a of [...actors]) {
      a.hurt -= dt;
      a.exposed -= dt;
      a.wait -= dt;
      const near = range(a, p),
        phase = clock + a.home * .01;
      switch (a.type) {
        case 'plate':
          if (!save.flags['weave-lock'] && (near < 43 || DB.world.items.some(i => i.kind === 'orb' && range(i, a) < 50))) power('weave-lock', a);
          continue;
        case 'cradle':
          if (near < 55 && p.wounds) {
            p.wounds = 0;
            ring(a, 70, '#a1ffc7');
          }
          continue;
        case 'crawler':
        case 'tainted':
          a.x = a.home + Math.sin(phase * 1.45) * (a.id.startsWith('weave') ? 44 : 92);
          if (near < 178 && visible(p, a)) a.x += DB.clamp(p.x - a.x, -48, 48) * .65;
          break;
        case 'wisp':
          a.x = a.home + Math.sin(phase * 1.3) * 113;
          a.y = a.base + Math.cos(phase * 1.9) * 53;
          if (a.boss && near < 590 && visible(a, p)) {
            if (!a.aim && a.wait <= 0) {
              a.aim = G.unit(p.x - a.x, p.y - a.y);
              a.wait = .78;
            }
            if (a.aim && a.wait <= 0) {
              bolts.push({
                x: a.x,
                y: a.y,
                d: a.aim,
                life: 3.4
              });
              a.aim = null;
              a.wait = a.hp > 4 ? 1.9 : 1.1;
            }
          } else if (a.boss) a.aim = null;
          if (near < 300 && visible(a, p)) {
            a.y += DB.clamp(p.y - a.y, -78, 78) * .52;
          }
          break;
        case 'bot':
          a.friendly = !!save.flags[a.id];
          a.x = a.home + Math.sin(phase) * 95;
          a.y = a.base + Math.cos(phase * 3) * 8;
          if (a.friendly) {
            if (near < 100) invulnerable = Math.max(invulnerable, .45);
            area(a, 100, 'impact');
          } else if (near < 54 && a.wait <= 0) {
            p.vx += Math.sign(p.x - a.x || 1) * 360;
            p.vy = -220;
            a.wait = 1;
            ring(a, 65, '#ffaa68');
          }
          continue;
        case 'moth':
        case 'grazer':
          a.x = a.home + Math.sin(phase) * 59;
          a.y = a.base + (a.type === 'moth' ? Math.sin(phase * 2) * 25 : 0);
          continue;
        case 'source':
          if (a.wait <= 0) {
            actors.push({
              type: 'bubble',
              home: a.x,
              x: a.x,
              y: a.y,
              base: a.y,
              id: a.id + '-' + clock
            });
            a.wait = 2.45;
          }
          continue;
        case 'bubble':
          a.y -= dt * 62;
          a.x = a.home + Math.sin(phase * 2) * 25;
          if (a.y < a.base - 385 || DB.world.shapes().some(i => G.contact({
            ...a,
            r: 16
          }, i)?.depth > 2)) a.dead = true;
          if (!grip && near < 39 && p.y < a.y && p.vy > 0) {
            DB.surfaceControl.release(p, 'bubble');
            p.vy = -715;
            p.jumps = 0;
            p.detach = .13;
            p.grounded = false;
            p.contacts = [];
            ring(a, 54, '#8af6ef');
            a.dead = true;
          }
          continue;
        default:
          continue;
      }
      if (grip || a.dead) continue;
      const attacking = p.mode?.id === 'spin' || p.mode?.id === 'slam' || p.burstUntil > DB.world.time || Math.hypot(p.vx, p.vy) > 465;
      if (near < 54 && attacking && visible(p, a)) harm(a, 'impact');
      for (const o of DB.world.items) if (o.kind === 'orb' && range(o, a) < 45 && Math.hypot(o.vx, o.vy) > 200) harm(a, 'impact');
      if (!a.dead && near < (a.boss ? 51 : 36) && invulnerable <= 0 && visible(p, a)) {
        if (wound(a)) return;
      }
    }
    actors = actors.filter(a => !a.dead);
    for (const d of level().doors) if (!grip && Math.abs(d.dir) === 1 && Math.abs(p.x - d.x) < 50 && Math.abs(p.y - d.y + 22) < 62 && input.x * d.dir > .2 && clock > .38) enter(d);
    if (transition) {
      const d = transition;
      transition = null;
      remember();
      if (d.to === 'beyond') {
        save.complete = true;
        write();
        DB.atlas.open(true);
      } else go(d.to, level().id);
    }
  }
  return {
    active,
    loadProgress,
    remember,
    start,
    fresh,
    tick,
    squeeze,
    movement,
    unlocked,
    go,
    get state() {
      return {
        actors,
        shots,
        bolts,
        lights,
        beam,
        rings,
        flash,
        clock,
        locked,
        fade,
        save,
        invulnerable,
        grip
      };
    },
    get squeezed() {
      return !!grip;
    }
  };
})();
