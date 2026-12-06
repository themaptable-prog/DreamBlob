'use strict';

DB.mechanicsController = (() => {
  const G = DB.geometry;
  function end(reason = 'ended') {
    const p = DB.world.player;
    if (!p?.mode) return;
    const previous = p.mode;
    p.mode = null;
    DB.mechanics.get(previous.id)?.exit?.(p, previous, reason);
    DB.diagnostics.record('mechanic:end', {
      id: previous.id,
      reason
    });
  }
  function start(id, data = {}) {
    const mechanic = DB.mechanics.get(id),
      p = DB.world.player;
    if (!mechanic || !DB.enabled(id)) {
      DB.app.toast(id + ' disabled');
      return false;
    }
    if (mechanic.can && !mechanic.can(p, data)) {
      DB.app.toast(mechanic.unavailable || mechanic.label + ' unavailable');
      DB.diagnostics.record('mechanic:refused', {
        id,
        reason: 'unavailable'
      });
      return false;
    }
    end('replaced');
    p.adhesion = false;
    const state = mechanic.enter?.(p, data) || {};
    if (!mechanic.instant) p.mode = {
      id,
      ...state
    };
    DB.diagnostics.record('mechanic:start', {
      id,
      input: data
    });
    DB.app.toast(state.label || mechanic.label);
    return true;
  }
  function jump(data) {
    const p = DB.world.player;
    if (p.held) {
      DB.carry.throwHeld(data);
      return;
    }
    if (!DB.enabled('jump')) return;
    if (p.jumps >= DB.value('jump.budget') && !p.grounded && !p.contacts.length && p.coyote <= 0) {
      DB.app.toast('No jumps remaining');
      return;
    }
    end('jump');
    DB.surfaceControl.release(p, 'jump');
    p.manualDetach = false;
    p.adhesion = false;
    const wall = p.contacts.find(c => Math.abs(c.normal.x) > 0.7),
      ceiling = p.contacts.find(c => c.normal.y > 0.65);
    const impulse = DB.value('jump.speed');
    if (wall) {
      p.vx = wall.normal.x * impulse * 0.7;
      p.vy = -impulse;
      p.jumps = 1;
    } else if (ceiling) {
      p.vx = data.x * impulse * 0.5;
      p.vy = impulse * 0.4;
      p.jumps = 1;
    } else {
      p.vy = -impulse;
      if (Math.abs(data.x) > 0.25) p.vx = data.x * impulse * 0.7;
      p.jumps++;
    }
    p.contacts = [];
    p.grounded = false;
    p.coyote = 0;
    p.detach = 0.22;
    DB.diagnostics.record('jump', {
      direction: data
    });
  }
  function update(input, dt) {
    const p = DB.world.player;
    if (p.held && !DB.enabled('grab')) DB.carry.drop('disabled');
    for (const command of input.commands) {
      if (command.action === 'throw') DB.carry.throwHeld(command.direction);else if (command.action === 'jump') jump(command.direction);else if (command.action === 'launch') start('launch', command);else if (command.action === 'spin') start('spin', command);else if (command.action === 'slam') start('slam', command);else if (command.action === 'tether') start('tether', command);else if (command.action === 'grab') start('grab');else if (command.action === 'hover' && !p.grounded && !p.mode) start('hover');else if (command.action === 'rise' && !p.grounded && !p.mode) {
        if (!p.floatUsed) start('float');else start('hover');
      } else if (command.action === 'tap') {
        if (p.mode?.id === 'tether') {
          end('tap release');
          DB.app.toast('Tether released');
          continue;
        }
        if (p.mode?.id === 'spin') continue;
        if (p.held) DB.carry.drop();else if (DB.surfaceControl.attached(p) || p.grounded) {
          DB.surfaceControl.release(p, 'tap', true);
          DB.app.toast('Detached · tap again to engage');
        } else {
          const hit = DB.surfaceControl.nearest(p);
          if (hit) start('attach', {
            hit
          });else if (p.mode) end('tap');else DB.app.toast('No surface within reach');
        }
      }
    }
    p.adhesion = !!p.attachment && !p.manualDetach;
    const m = p.mode && DB.mechanics.get(p.mode.id);
    if (p.mode && (!m || !DB.enabled(p.mode.id))) end('removed or disabled');
    if (p.mode) {
      const state = p.mode;
      if (state.remaining != null) {
        state.remaining -= dt;
        if (state.remaining <= 0) end('expired');
      }
      if (p.mode) m.update?.(p, p.mode, input, dt);
    }
    if (!p.mode && !(p.attachment?.pullRemaining > 0)) {
      if (!DB.surfacePaths.drive(p, input, dt)) {
        const contact = p.contacts.find(c => c.normal.y < -0.65) || p.contacts[0];
        const wall = contact && Math.abs(contact.normal.x) > 0.65,
          ceiling = contact && contact.normal.y > 0.65;
        const canCrawl = !p.manualDetach && p.detach <= 0 && (wall && DB.value('move.wall') || ceiling && DB.value('move.ceiling') || !!p.attachment);
        if (contact && p.detach <= 0 && (p.grounded || canCrawl)) {
          const normal = contact.normal,
            tangent = {
              x: -normal.y,
              y: normal.x
            };
          const direction = input.x * tangent.x + input.y * tangent.y;
          const speed = p.grounded ? DB.value('move.speed') : wall && DB.value('move.wall') || ceiling && DB.value('move.ceiling') ? DB.value('move.crawl') : 0;
          const grip = contact.item.material === 'ice' ? 0.02 : contact.item.grip ?? 0.45;
          const current = p.vx * tangent.x + p.vy * tangent.y,
            target = direction * speed;
          const next = current + DB.clamp(target - current, -DB.value('move.accel') * Math.max(0.03, grip) * dt, DB.value('move.accel') * Math.max(0.03, grip) * dt);
          p.vx = tangent.x * next - normal.x * 6;
          p.vy = tangent.y * next - normal.y * 6;
          p.adhesion = canCrawl;
        } else {
          const target = input.x * DB.value('move.speed');
          const accel = DB.value('move.accel') * DB.value('move.air') * dt;
          if (Math.abs(input.x) > 0.02) p.vx += DB.clamp(target - p.vx, -accel, accel);else p.vx *= Math.pow(0.65, dt);
        }
      }
    }
    if (input.x) p.facing = Math.sign(input.x);
    if (input.magnet && DB.enabled('magnetism')) {
      const max = DB.value('magnetism.range'),
        force = DB.value('magnetism.force');
      for (const orb of DB.world.items.filter(i => i.kind === 'orb' && i.id !== p.held)) {
        const dx = p.x - orb.x,
          dy = p.y - orb.y,
          d = Math.hypot(dx, dy);
        if (d > max || d < 1) continue;
        const factor = (1 - d / max) * force * dt;
        orb.vx += dx / d * factor * input.magnet.y;
        orb.vy += dy / d * factor * input.magnet.y;
        p.vx -= dx / d * factor * input.magnet.x * 0.4;
        p.vy -= dy / d * factor * input.magnet.x * 0.4;
      }
    }
    if (DB.value('debug.trace') && DB.world.tick % 12 === 0) DB.diagnostics.record('motion', {
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      owner: p.mode?.id || (p.adhesion ? 'crawl' : 'movement')
    });
  }
  function afterPhysics(input, dt) {
    const p = DB.world.player;
    if (p.mode) DB.mechanics.get(p.mode.id)?.afterPhysics?.(p, p.mode, input, dt);
  }
  return {
    start,
    end,
    jump,
    update,
    afterPhysics
  };
})();
(() => {
  DB.defineMechanic = definition => {
    if (DB.mechanics.get(definition.id)) throw Error('Mechanic already registered: ' + definition.id);
    const disposers = [];
    const enabled = DB.setting({
      id: 'ability.' + definition.id,
      owner: definition.id,
      group: 'Abilities',
      label: definition.label,
      type: 'boolean',
      default: true
    });
    for (const spec of definition.controls || []) DB.setting({
      ...spec,
      owner: definition.id
    });
    const unsubscribe = DB.events.on('setting:changed', data => {
      if (data.id === enabled.id && !data.value) {
        if (DB.world.player?.mode?.id === definition.id) DB.mechanicsController.end('disabled');
        definition.disable?.();
      }
    });
    disposers.push(unsubscribe);
    DB.mechanics.add({
      ...definition,
      dispose() {
        DB.input?.cancel();
        if (DB.world.player?.mode?.id === definition.id) DB.mechanicsController.end('unregistered');
        definition.disable?.();
        disposers.forEach(fn => fn());
        for (const setting of DB.settings.all()) if (setting.owner === definition.id) DB.settings.remove(setting.id);
        definition.dispose?.();
      }
    });
    return () => DB.mechanics.remove(definition.id);
  };
  const add = DB.defineMechanic;
  add({
    id: 'jump',
    label: 'Jump',
    instant: true,
    help: 'Flick away from the blob, or press Space. Wall and ceiling contacts provide their own jump-off direction.'
  });
  add({
    id: 'launch',
    label: 'Launch',
    instant: true,
    help: 'Drag from the blob and release. Gestures → Blob aiming selects Pull back or Drag outward. The dotted path includes power and gravity up to the first impact. Re-enter the blob to cycle Launch / Spin.',
    enter(p, input) {
      DB.surfaceControl.release(p, 'launch');
      p.manualDetach = false;
      const velocity = DB.motion.launchVelocity(input.distance, input.direction);
      p.vx = velocity.vx;
      p.vy = velocity.vy;
      p.detach = 0.2;
      p.contacts = [];
      p.grounded = false;
    }
  });
  add({
    id: 'spin',
    label: 'Spin',
    help: 'Spin sticks around corners and onto the next surface. While spinning, press and hold to turn sticking off and launch from an edge. Release to make the next contact sticky again.',
    controls: [{
      id: 'spin.sticky',
      group: 'Spin',
      label: 'Sticky by default',
      type: 'boolean',
      default: true
    }],
    enter(p, input) {
      DB.surfaceControl.release(p, 'spin');
      p.manualDetach = false;
      p.detach = 0.1;
      p.vx = input.direction.x * DB.value('spin.speed');
      p.vy = input.direction.y * DB.value('spin.speed');
      return DB.motion.spinState(input.direction);
    },
    update(p, mode, input) {
      DB.motion.setSticky(p, mode, DB.value('spin.sticky') && !input.spinFree);
      DB.motion.spinVelocity(p, mode);
    },
    afterPhysics(p, mode, input, dt) {
      const transfer = DB.motion.roll(p, mode, {
        dt
      });
      if (transfer) DB.diagnostics.record('spin:surface-transfer', transfer);
    }
  });
  add({
    id: 'attach',
    label: 'Surface engage',
    instant: true,
    help: 'Tap to detach from a wall, roof or floor. While airborne, tap near a surface to reach toward it and engage again.',
    controls: [{
      id: 'surface.reach',
      group: 'Surface engage',
      label: 'Engage reach',
      type: 'number',
      default: 42,
      min: 10,
      max: 110,
      step: 2
    }, {
      id: 'surface.pullTime',
      group: 'Surface engage',
      label: 'Reach time (seconds)',
      type: 'number',
      default: 0.14,
      min: 0.06,
      max: 0.4,
      step: 0.01
    }],
    can: (p, input) => !!input.hit,
    enter(p, input) {
      DB.surfaceControl.engage(p, input.hit);
      return {
        label: 'Engaged'
      };
    },
    disable() {
      if (DB.world.player) DB.surfaceControl.release(DB.world.player, 'disabled', !!DB.world.player.attachment);
    }
  });
  add({
    id: 'slam',
    label: 'Slam',
    help: 'Swipe downward anywhere in play while airborne. Tap to disengage from a wall or roof first. The red falling blob splashes on landing and pushes nearby movable objects outward.',
    unavailable: 'Detach from the surface before slamming',
    controls: [{
      id: 'slam.speed',
      group: 'Slam',
      label: 'Fall speed',
      type: 'number',
      default: 1300,
      min: 350,
      max: 2400,
      step: 25
    }, {
      id: 'slam.radius',
      group: 'Slam',
      label: 'Impact radius',
      type: 'number',
      default: 190,
      min: 50,
      max: 420,
      step: 5
    }, {
      id: 'slam.force',
      group: 'Slam',
      label: 'Object push impulse',
      type: 'number',
      default: 800,
      min: 100,
      max: 1800,
      step: 25
    }, {
      id: 'slam.swipeDistance',
      group: 'Gestures',
      label: 'Slam swipe distance (px)',
      type: 'number',
      default: 48,
      min: 24,
      max: 130,
      step: 2
    }, {
      id: 'slam.swipeTime',
      group: 'Gestures',
      label: 'Slam swipe window (ms)',
      type: 'number',
      default: 350,
      min: 120,
      max: 700,
      step: 10
    }],
    can: p => DB.surfaceControl.airborne(p),
    enter(p) {
      DB.surfaceControl.release(p, 'slam');
      DB.carry.drop('slam');
      p.manualDetach = true;
      p.detach = 0.2;
      p.contacts = [];
      p.grounded = false;
      p.vx *= 0.15;
      p.vy = DB.value('slam.speed');
      p.splash = null;
      return {
        noGravity: true,
        remaining: 6
      };
    },
    update(p, mode, input, dt) {
      p.vx *= Math.exp(-10 * dt);
      p.vy = DB.value('slam.speed');
    },
    afterPhysics(p) {
      const floor = p.contacts.find(c => c.normal.y < -0.55);
      if (!floor || p.dead) return;
      const radius = DB.value('slam.radius'),
        force = DB.value('slam.force');
      const impact = {
        x: floor.point.x,
        y: floor.point.y,
        normal: {
          ...floor.normal
        },
        radius
      };
      for (const orb of DB.world.items.filter(item => item.kind === 'orb')) {
        const dx = orb.x - impact.x,
          dy = orb.y - impact.y;
        const distance = Math.hypot(dx, dy);
        if (distance > radius + orb.w / 2) continue;
        const weight = DB.clamp(1 - Math.max(0, distance - orb.w / 2) / radius, 0, 1);
        const direction = DB.geometry.unit(dx, dy - 30);
        orb.vx += direction.x * force * weight;
        orb.vy += direction.y * force * weight - 100 * weight;
        orb.ignorePlayerUntil = DB.world.time + 0.18;
      }
      p.vx = p.vy = 0;
      p.manualDetach = false;
      p.detach = 0;
      p.splash = {
        started: DB.world.time,
        duration: 0.42,
        normal: {
          ...floor.normal
        }
      };
      DB.mechanicsController.end('impact');
      DB.events.emit('slam:impact', impact);
      DB.diagnostics.record('slam:impact', impact);
    }
  });
  add({
    id: 'float',
    label: 'Float',
    help: 'While airborne, drag upward and keep holding. Drag in any direction to steer. One float is available until the next floor landing.',
    can: p => !p.floatUsed && !p.grounded,
    enter(p) {
      p.floatUsed = true;
      p.vx *= 0.4;
      p.vy = 0;
      return {
        noGravity: true,
        remaining: DB.value('float.duration')
      };
    },
    update(p, mode, input, dt) {
      const k = Math.min(1, dt * 8);
      p.vx += (input.x * DB.value('float.speed') - p.vx) * k;
      p.vy += (input.y * DB.value('float.speed') - p.vy) * k;
    },
    afterPhysics(p) {
      if (p.contacts.length) DB.mechanicsController.end('surface contact');
    }
  });
  add({
    id: 'hover',
    label: 'Hover',
    help: 'Hold still off the blob while airborne to slow and hover. Releasing the touch ends the hover.',
    can: p => !p.grounded,
    enter(p) {
      return {
        noGravity: true,
        remaining: DB.value('hover.duration')
      };
    },
    update(p, mode, input, dt) {
      if (!input.down) {
        DB.mechanicsController.end('released');
        return;
      }
      p.vx *= Math.exp(-6 * dt);
      p.vy *= Math.exp(-12 * dt);
    }
  });
  add({
    id: 'tether',
    label: 'Tether',
    help: 'Drag the > icon toward a surface or anchor. Re-enter the blob to switch Grapple / Rope. While connected, tap anywhere or the × icon to release. Grapple releases automatically on arrival or if blocked.',
    can(p, input) {
      const hit = DB.geometry.ray(p, input.direction, DB.world.items, DB.value('tether.range'), i => !i.broken && (i.kind === 'anchor' || i.kind === 'surface' && i.material !== 'hazard'));
      input.hit = hit;
      return !!hit;
    },
    enter(p, input) {
      DB.surfaceControl.release(p, 'tether');
      p.manualDetach = false;
      p.detach = 0.2;
      const hit = input.hit;
      return {
        noGravity: input.tetherMode !== 'rope',
        targetId: hit.item.id,
        local: DB.geometry.localPoint(hit.item, hit),
        lastDistance: Infinity,
        stalled: 0,
        x: hit.x,
        y: hit.y,
        length: Math.max(50, Math.hypot(hit.x - p.x, hit.y - p.y)),
        tetherMode: input.tetherMode
      };
    },
    update(p, mode, input, dt) {
      const target = DB.world.items.find(i => i.id === mode.targetId && !i.broken);
      if (!target) {
        DB.mechanicsController.end('target removed');
        return;
      }
      const anchor = DB.geometry.worldPoint(target, mode.local);
      mode.x = anchor.x;
      mode.y = anchor.y;
      if (mode.tetherMode === 'grapple') {
        const distance = Math.hypot(mode.x - p.x, mode.y - p.y);
        if (distance < p.r + 14) {
          DB.mechanicsController.end('arrived');
          DB.app.toast('Grapple arrived · released');
          return;
        }
        mode.stalled = distance < mode.lastDistance - 0.5 ? 0 : mode.stalled + dt;
        mode.lastDistance = distance;
        if (mode.stalled > 0.4) {
          DB.mechanicsController.end('blocked');
          DB.app.toast('Grapple blocked · released');
          return;
        }
        const dir = DB.geometry.unit(mode.x - p.x, mode.y - p.y);
        p.vx = dir.x * DB.value('tether.pull');
        p.vy = dir.y * DB.value('tether.pull');
      } else {
        p.vx += input.x * 550 * dt;
        mode.length = DB.clamp(mode.length + input.y * 180 * dt, 50, DB.value('tether.range'));
      }
    },
    exit(p, mode, reason) {
      DB.surfaceControl.release(p, 'tether ' + reason);
      p.manualDetach = true;
      p.detach = 0.3;
      p.adhesion = false;
      if (reason === 'arrived' || reason === 'blocked') {
        p.vx *= 0.2;
        p.vy *= 0.2;
      }
    },
    afterPhysics(p, mode) {
      if (mode.tetherMode !== 'rope') return;
      const dx = p.x - mode.x,
        dy = p.y - mode.y,
        d = Math.hypot(dx, dy);
      if (d > mode.length) {
        const nx = dx / d,
          ny = dy / d,
          tx = mode.x + nx * mode.length,
          ty = mode.y + ny * mode.length;
        const blocked = DB.world.shapes().some(s => s.material !== 'permeable' && DB.geometry.contact({
          x: tx,
          y: ty,
          r: p.r
        }, s)?.depth > 1);
        if (blocked) {
          DB.mechanicsController.end('rope blocked by geometry');
          return;
        }
        p.x = tx;
        p.y = ty;
        const away = p.vx * nx + p.vy * ny;
        if (away > 0) {
          p.vx -= away * nx;
          p.vy -= away * ny;
        }
      }
    }
  });
  add({
    id: 'magnetism',
    label: 'Magnetism',
    instant: true,
    help: 'Hold and drag the ◉ icon. Down attracts orbs, up repels; horizontal drag pulls the blob toward or away from the field.'
  });
  add({
    id: 'grab',
    label: 'Grab & throw',
    instant: true,
    help: 'Hold the blob until the ring completes to grab the highlighted nearby orb. Drag from the blob and release to throw; tap off the blob to drop. Turning this switch off drops any held orb and disables both pickup and throwing.',
    unavailable: 'Move closer to an orb to grab it',
    controls: [{
      id: 'grab.reach',
      group: 'Grab & throw',
      label: 'Grab reach beyond edges',
      type: 'number',
      default: 90,
      min: 10,
      max: 240,
      step: 5
    }, {
      id: 'grab.holdSlop',
      group: 'Grab & throw',
      label: 'Hold drift tolerance (px)',
      type: 'number',
      default: 22,
      min: 12,
      max: 45,
      step: 1
    }],
    can: p => !!DB.carry.held(p) || !!DB.carry.nearest(p),
    enter(p) {
      DB.carry.grab(p);
      return {
        label: 'Grabbed · drag the blob to throw'
      };
    },
    disable() {
      DB.carry.drop('disabled');
      DB.input?.cancel();
    }
  });
})();
