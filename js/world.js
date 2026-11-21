'use strict';

DB.world = (() => {
  const G = DB.geometry;
  let definition,
    items = [],
    player,
    tick = 0,
    time = 0,
    checkpoint,
    goalReached = false;
  function playerState(spawn) {
    return {
      x: spawn.x,
      y: spawn.y,
      px: spawn.x,
      py: spawn.y,
      vx: 0,
      vy: 0,
      r: DB.value('physics.radius'),
      contacts: [],
      grounded: false,
      jumps: 0,
      coyote: 0,
      mode: null,
      floatUsed: false,
      held: null,
      detach: 0,
      facing: 1
    };
  }
  const instantiate = item => ({
    ...DB.clone(item),
    previousX: item.x,
    previousY: item.y,
    dx: 0,
    dy: 0,
    broken: false,
    vx: 0,
    vy: 0
  });
  function load(level, {
    keepPlayer = false
  } = {}) {
    validate(level);
    const previous = keepPlayer && player ? {
      x: player.x,
      y: player.y
    } : null;
    DB.input?.cancel();
    DB.mechanics.all().forEach(m => m.reset?.());
    definition = DB.clone(level);
    items = definition.items.map(instantiate);
    tick = 0;
    time = 0;
    checkpoint = DB.clone(definition.spawn);
    goalReached = false;
    player = playerState(previous || checkpoint);
    DB.events.emit('world:loaded', definition.id);
    DB.diagnostics.record('level:load', {
      id: definition.id
    });
  }
  function respawn() {
    DB.input.cancel();
    player = playerState(checkpoint);
    items = definition.items.map(instantiate);
    goalReached = false;
    DB.events.emit('player:respawn');
    DB.diagnostics.record('player:respawn', checkpoint);
  }
  function validate(level) {
    const finite = v => typeof v === 'number' && Number.isFinite(v);
    if (!level || typeof level.name !== 'string' || !finite(level.width) || !finite(level.height) || level.width < 200 || level.height < 200 || level.width > 100000 || level.height > 100000 || !level.spawn || !finite(level.spawn.x) || !finite(level.spawn.y) || !Array.isArray(level.items) || level.items.length > 3000) throw Error('Invalid level data');
    const ids = new Set();
    for (const i of level.items) {
      if (typeof i.id !== 'string' || !i.id || ids.has(i.id)) throw Error('Every item needs a unique ID');
      ids.add(i.id);
      if (!['surface', 'orb', 'anchor', 'checkpoint', 'goal'].includes(i.kind) || ![i.x, i.y, i.w, i.h].every(finite) || i.w < 4 || i.h < 4 || i.rot != null && !finite(i.rot)) throw Error('Invalid item: ' + i.id);
      if (i.material != null && !['solid', 'ice', 'bounce', 'breakable', 'permeable', 'hazard', 'oneway'].includes(i.material)) throw Error('Unknown material: ' + i.material);
      if (i.grip != null && (!finite(i.grip) || i.grip < 0 || i.grip > 1)) throw Error('Invalid grip');
      if (i.strength != null && (!finite(i.strength) || i.strength < 1 || i.strength > 3)) throw Error('Invalid strength');
      if (i.points && (!Array.isArray(i.points) || i.points.length < 3 || i.points.length > 64 || i.points.some(p => !finite(p.x) || !finite(p.y)))) throw Error('Invalid polygon: ' + i.id);
      if (i.points && !G.validPolygon(i.points)) throw Error('Polygon crosses itself or has no area: ' + i.id);
      if (i.motion && (![i.motion.dx, i.motion.dy, i.motion.period, i.motion.phase].every(finite) || i.motion.period < 0.2)) throw Error('Invalid movement: ' + i.id);
    }
    return level;
  }
  function shapes() {
    return items.filter(i => i.kind === 'surface' && !i.broken);
  }
  function collidable(item, body) {
    return !item.broken && item.kind === 'surface' && !(item.material === 'permeable' && body.mode?.id === 'spin' && DB.value('spin.strength') >= (item.strength || 1));
  }
  function collide(body, collect) {
    const contacts = [];
    for (let pass = 0; pass < 3; pass++) {
      for (const item of items) {
        if (!collidable(item, body)) continue;
        const hit = G.contact(body, item, 0.7);
        if (!hit) continue;
        if (item.material === 'oneway' && (hit.normal.y > -0.65 || body.vy < -5 || body.py + body.r > hit.point.y + 5)) continue;
        if (body === player && item.material === 'hazard') {
          player.dead = true;
          continue;
        }
        if (body === player && player.mode?.id === 'spin' && item.material === 'breakable' && DB.value('spin.strength') >= (item.strength || 1)) {
          item.broken = true;
          DB.events.emit('surface:broken', {
            x: item.x,
            y: item.y
          });
          DB.diagnostics.record('surface:broken', {
            id: item.id
          });
          continue;
        }
        if (hit.depth > 0) {
          body.x += hit.normal.x * hit.depth;
          body.y += hit.normal.y * hit.depth;
        }
        const into = body.vx * hit.normal.x + body.vy * hit.normal.y;
        if (into < 0) {
          const bounce = item.material === 'bounce' && hit.normal.y < -0.5 ? 1.2 : 0;
          body.vx -= (1 + bounce) * into * hit.normal.x;
          body.vy -= (1 + bounce) * into * hit.normal.y;
        }
        if (!contacts.some(c => c.item.id === item.id && G.dot(c.normal, hit.normal) > 0.98)) contacts.push(hit);
      }
    }
    if (collect) {
      body.contacts = contacts;
      body.grounded = contacts.some(c => c.normal.y < -0.65);
    }
  }
  function updateMoving(dt) {
    for (const i of items) {
      i.previousX = i.x;
      i.previousY = i.y;
      const def = definition.items.find(d => d.id === i.id);
      if (def.motion) {
        const f = (1 - Math.cos(time * Math.PI * 2 / def.motion.period + def.motion.phase)) / 2;
        i.x = def.x + def.motion.dx * f;
        i.y = def.y + def.motion.dy * f;
      }
      i.dx = i.x - i.previousX;
      i.dy = i.y - i.previousY;
    }
  }
  function integrate(body, dt, gravity = true) {
    if (gravity) body.vy = Math.min(body.vy + DB.value('physics.gravity') * dt, DB.value('physics.terminal'));
    const n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(body.vx, body.vy) * dt / (body.r * 0.5))));
    for (let s = 0; s < n; s++) {
      body.px = body.x;
      body.py = body.y;
      body.x += body.vx * dt / n;
      body.y += body.vy * dt / n;
      collide(body, s === n - 1);
    }
  }
  function step(dt) {
    tick++;
    time += dt;
    const p = player;
    p.detach = Math.max(0, p.detach - dt);
    const oldContacts = p.contacts;
    updateMoving(dt);
    if (!p.mode && p.detach === 0) {
      const ride = oldContacts.find(c => c.normal.y < -0.65 || Math.abs(c.normal.x) > 0.7);
      if (ride) {
        p.x += ride.item.dx;
        p.y += ride.item.dy;
      }
    }
    p.coyote = p.grounded ? DB.settings.get('jump.coyote')?.value || 0 : Math.max(0, p.coyote - dt);
    const input = DB.input.frame();
    DB.mechanicsController.update(input, dt);
    integrate(p, dt, !p.mode?.noGravity && !p.adhesion);
    DB.mechanicsController.afterPhysics(input, dt);
    if (p.grounded) {
      p.jumps = 0;
      p.floatUsed = false;
    }
    for (const orb of items.filter(i => i.kind === 'orb')) {
      if (p.held === orb.id) {
        const d = DB.input.aimDirection();
        orb.x = p.x + d.x * (p.r + orb.w / 2 + 7);
        orb.y = p.y + d.y * (p.r + orb.h / 2 + 7);
        orb.vx = orb.vy = 0;
        continue;
      }
      orb.r = orb.w / 2;
      integrate(orb, dt);
      orb.vx *= Math.pow(0.3, dt);
      const dx = p.x - orb.x,
        dy = p.y - orb.y,
        distance = Math.hypot(dx, dy),
        overlap = p.r + orb.r - distance;
      if (overlap > 0) {
        const normal = G.unit(dx, dy);
        p.x += normal.x * overlap;
        p.y += normal.y * overlap;
        orb.vx -= normal.x * overlap * 18;
        if (normal.y < -0.65) {
          p.grounded = true;
          p.jumps = 0;
          p.vy = Math.min(p.vy, 0);
        }
      }
    }
    for (const marker of items.filter(i => ['checkpoint', 'goal'].includes(i.kind))) {
      if (Math.abs(p.x - marker.x) < marker.w / 2 + p.r && Math.abs(p.y - marker.y) < marker.h / 2 + p.r) {
        if (marker.kind === 'checkpoint' && checkpoint.id !== marker.id) {
          checkpoint = {
            x: marker.x,
            y: marker.y - marker.h / 2 - p.r,
            id: marker.id
          };
          DB.app.toast('Checkpoint');
          DB.diagnostics.record('checkpoint', {
            id: marker.id
          });
        }
        if (marker.kind === 'goal' && !goalReached) {
          goalReached = true;
          DB.app.toast('Dream reached · keep exploring');
          DB.events.emit('level:complete');
        }
      }
    }
    if (p.dead || p.y > definition.height + 250 || Math.abs(p.x) > definition.width + 500) respawn();
    DB.diagnostics.guard();
  }
  const snapshot = () => ({
    tick,
    time,
    player: DB.clone(player),
    checkpoint: DB.clone(checkpoint),
    goalReached,
    items: items.map(i => ({
      id: i.id,
      x: i.x,
      y: i.y,
      vx: i.vx,
      vy: i.vy,
      broken: i.broken
    }))
  });
  function restore(data) {
    if (!data || !data.player || !Array.isArray(data.items) || ![data.player.x, data.player.y, data.player.vx, data.player.vy].every(Number.isFinite)) throw Error('Invalid session state');
    // References and transient gestures are deliberately reconstructed, never trusted from files.
    const p = playerState(data.player);
    p.vx = data.player.vx;
    p.vy = data.player.vy;
    p.jumps = DB.clamp(Number(data.player.jumps) || 0, 0, 5);
    player = p;
    tick = Math.max(0, Number(data.tick) || 0);
    time = Math.max(0, Number(data.time) || 0);
    for (const saved of data.items) {
      const item = items.find(i => i.id === saved.id);
      if (item && [saved.x, saved.y, saved.vx, saved.vy].every(Number.isFinite)) {
        Object.assign(item, {
          x: saved.x,
          y: saved.y,
          vx: saved.vx,
          vy: saved.vy,
          broken: !!saved.broken
        });
      }
    }
    if (data.checkpoint && [data.checkpoint.x, data.checkpoint.y].every(Number.isFinite)) checkpoint = DB.clone(data.checkpoint);
    DB.input.cancel();
    DB.events.emit('player:respawn');
  }
  return {
    get definition() {
      return definition;
    },
    get items() {
      return items;
    },
    get player() {
      return player;
    },
    get tick() {
      return tick;
    },
    get time() {
      return time;
    },
    load,
    respawn,
    validate,
    step,
    shapes,
    snapshot,
    restore,
    authored: () => DB.clone(definition),
    syncEdit() {
      items = definition.items.map(instantiate);
    },
    setDefinition(level) {
      validate(level);
      definition = DB.clone(level);
      this.syncEdit();
    },
    envelope(type, data) {
      return {
        type: 'dreamblob-' + type,
        schemaVersion: DB.meta.format,
        projectVersion: DB.meta.version,
        ...data
      };
    }
  };
})();
