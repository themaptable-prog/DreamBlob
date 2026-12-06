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
      facing: 1,
      attachment: null,
      manualDetach: false,
      reach: null,
      splash: null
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
  function collide(body, collect, context = {}) {
    const contacts = [];
    const collisionItems = context.items || items;
    const isPlayer = context.playerBody ?? body === player;
    for (let pass = 0; pass < 3; pass++) {
      for (const item of collisionItems) {
        if (!collidable(item, body)) continue;
        const cached = context.geometry?.get(item.id);
        if (cached && (body.x + body.r + 1 < cached.minX || body.x - body.r - 1 > cached.maxX || body.y + body.r + 1 < cached.minY || body.y - body.r - 1 > cached.maxY)) continue;
        const hit = G.contact(body, item, 0.7, cached?.points);
        if (!hit) continue;
        if (item.material === 'oneway' && (hit.normal.y > -0.65 || body.vy < -5 || body.py + body.r > hit.point.y + 5)) continue;
        if (isPlayer && item.material === 'hazard') {
          body.dead = true;
          context.hits?.push(hit);
          continue;
        }
        if (isPlayer && body.mode?.id === 'spin' && item.material === 'breakable' && DB.value('spin.strength') >= (item.strength || 1)) {
          item.broken = true;
          if (!context.preview) {
            DB.events.emit('surface:broken', {
              x: item.x,
              y: item.y
            });
            DB.diagnostics.record('surface:broken', {
              id: item.id
            });
          }
          continue;
        }
        context.hits?.push(hit);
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
  function integrate(body, dt, gravity = true, context = {}) {
    if (gravity) body.vy = Math.min(body.vy + DB.value('physics.gravity') * dt, DB.value('physics.terminal'));
    const n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(body.vx, body.vy) * dt / (body.r * 0.5))));
    for (let s = 0; s < n; s++) {
      body.px = body.x;
      body.py = body.y;
      body.x += body.vx * dt / n;
      body.y += body.vy * dt / n;
      collide(body, s === n - 1, context);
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
    DB.surfaceControl.before(p, dt);
    p.coyote = p.grounded ? DB.settings.get('jump.coyote')?.value || 0 : Math.max(0, p.coyote - dt);
    const input = DB.input.frame();
    DB.mechanicsController.update(input, dt);
    integrate(p, dt, !p.mode?.noGravity && !p.adhesion);
    DB.mechanicsController.afterPhysics(input, dt);
    DB.surfaceControl.after(p);
    if (p.grounded) {
      p.manualDetach = false;
      p.jumps = 0;
      p.floatUsed = false;
    }
    for (const orb of items.filter(i => i.kind === 'orb')) {
      if (p.held === orb.id) {
        Object.assign(orb, DB.carry.pose(p, orb), {
          vx: 0,
          vy: 0
        });
        continue;
      }
      orb.r = orb.w / 2;
      integrate(orb, dt);
      orb.vx *= Math.pow(0.3, dt);
      if ((orb.ignorePlayerUntil || 0) > time) continue;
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
  function predictShot(shot, duration = 2.5) {
    if (!['launch', 'spin', 'throw'].includes(shot.action)) return null;
    if (shot.action !== 'throw' && !DB.enabled(shot.action)) return null;
    const thrown = shot.action === 'throw';
    const orb = thrown && items.find(i => i.id === player.held);
    if (thrown && (!orb || !DB.enabled('grab'))) return null;
    const origin = orb ? DB.carry.pose(player, orb, shot.direction) : player;
    const body = {
      x: origin.x,
      y: origin.y,
      r: orb ? orb.w / 2 : player.r,
      vx: 0,
      vy: 0,
      contacts: [],
      grounded: false,
      mode: null
    };
    let power = 1;
    if (shot.action === 'spin') {
      body.mode = DB.motion.spinState(shot.direction);
      body.vx = shot.direction.x * DB.value('spin.speed');
      body.vy = shot.direction.y * DB.value('spin.speed');
    } else if (thrown) Object.assign(body, DB.motion.throwVelocity(shot.direction));else {
      const velocity = DB.motion.launchVelocity(shot.distance, shot.direction);
      body.vx = velocity.vx;
      body.vy = velocity.vy;
      power = velocity.power;
    }
    const predictedItems = items.map(i => ({
      ...i
    }));
    const geometry = new Map();
    const moving = [];
    function cache(item) {
      if (item.kind !== 'surface') return;
      const points = G.points(item);
      geometry.set(item.id, {
        points,
        minX: Math.min(...points.map(v => v.x)),
        maxX: Math.max(...points.map(v => v.x)),
        minY: Math.min(...points.map(v => v.y)),
        maxY: Math.max(...points.map(v => v.y))
      });
    }
    for (const item of predictedItems) {
      cache(item);
      const authored = definition.items.find(d => d.id === item.id);
      if (authored?.motion) moving.push({
        item,
        authored
      });
    }
    const context = {
      items: predictedItems,
      preview: true,
      playerBody: !thrown,
      geometry,
      hits: []
    };
    const points = [{
      x: body.x,
      y: body.y,
      time: 0
    }];
    const dt = 1 / 120;
    let impact = null;
    for (let frame = 0; frame < Math.ceil(duration / dt); frame++) {
      for (const {
        item,
        authored
      } of moving) {
        const f = (1 - Math.cos((time + (frame + 1) * dt) * Math.PI * 2 / authored.motion.period + authored.motion.phase)) / 2;
        item.x = authored.x + authored.motion.dx * f;
        item.y = authored.y + authored.motion.dy * f;
        cache(item);
      }
      if (body.mode) {
        body.mode.remaining -= dt;
        if (body.mode.remaining <= 0) body.mode = null;
      }
      if (body.mode) DB.motion.spinVelocity(body, body.mode);else if (!thrown) body.vx *= Math.pow(0.65, dt);
      context.hits.length = 0;
      integrate(body, dt, !body.mode?.noGravity, context);
      if (thrown) body.vx *= Math.pow(0.3, dt);
      if (body.mode) DB.motion.roll(body, body.mode, {
        items: predictedItems,
        dt
      });
      // Ballistic previews end at first contact; rolling previews follow transfers.
      if (body.dead || context.hits.length && !body.mode) {
        impact = {
          x: body.x,
          y: body.y,
          surfaceId: context.hits[0]?.item.id
        };
        points.push({
          x: body.x,
          y: body.y,
          time: (frame + 1) * dt
        });
        break;
      }
      if (frame % 4 === 3) points.push({
        x: body.x,
        y: body.y,
        time: (frame + 1) * dt
      });
      if (body.y > definition.height + 250) break;
    }
    if (points.at(-1).x !== body.x || points.at(-1).y !== body.y) points.push({
      x: body.x,
      y: body.y
    });
    return {
      points,
      impact,
      power,
      radius: body.r,
      action: shot.action
    };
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
      broken: i.broken,
      ignorePlayerFor: Math.max(0, (i.ignorePlayerUntil || 0) - time)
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
          broken: !!saved.broken,
          ignorePlayerUntil: time + DB.clamp(Number(saved.ignorePlayerFor) || 0, 0, 0.18)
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
    predictShot,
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
