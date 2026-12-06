'use strict';

DB.carry = (() => {
  const G = DB.geometry;
  function held(player = DB.world.player) {
    return DB.world.items.find(item => item.kind === 'orb' && item.id === player?.held) || null;
  }
  function nearest(player = DB.world.player) {
    if (!player || !DB.enabled('grab')) return null;
    const reach = DB.value('grab.reach');
    return DB.world.items.filter(item => item.kind === 'orb' && Math.hypot(item.x - player.x, item.y - player.y) <= player.r + item.w / 2 + reach).sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0] || null;
  }
  function holdSlop() {
    return Math.max(DB.value('input.drag'), DB.settings.get('grab.holdSlop')?.value || 0);
  }
  function pose(player, orb, direction = DB.input.aimDirection()) {
    const preferred = G.unit(direction.x, direction.y);
    const directions = [preferred, {
      x: 0,
      y: -1
    }, {
      x: player.facing || 1,
      y: 0
    }, {
      x: -(player.facing || 1),
      y: 0
    }];
    const distance = player.r + orb.w / 2 + 7;
    let best = null;
    for (const direction of directions) {
      const position = {
        x: player.x + direction.x * distance,
        y: player.y + direction.y * distance
      };
      const overlaps = DB.world.shapes().map(surface => G.contact({
        ...position,
        r: orb.w / 2
      }, surface)).filter(Boolean);
      const depth = Math.max(0, ...overlaps.map(hit => hit.depth));
      if (!best || depth < best.depth) best = {
        ...position,
        depth
      };
      if (depth < 0.1) break;
    }
    return {
      x: best.x,
      y: best.y
    };
  }
  function grab(player = DB.world.player) {
    if (!DB.enabled('grab')) return false;
    if (held(player)) return true;
    const orb = nearest(player);
    if (!orb) return false;
    player.held = orb.id;
    Object.assign(orb, pose(player, orb), {
      vx: 0,
      vy: 0
    });
    delete orb.ignorePlayerUntil;
    DB.diagnostics.record('object:grabbed', {
      id: orb.id
    });
    return true;
  }
  function drop(reason = 'drop') {
    const player = DB.world.player;
    if (!player) return false;
    const orb = held(player);
    player.held = null;
    if (!orb) return false;
    Object.assign(orb, pose(player, orb), {
      vx: player.vx,
      vy: player.vy,
      ignorePlayerUntil: DB.world.time + 0.18
    });
    DB.diagnostics.record('object:dropped', {
      id: orb.id,
      reason
    });
    if (reason === 'drop') DB.app.toast('Dropped');
    return true;
  }
  function throwHeld(direction) {
    if (!DB.enabled('grab')) {
      drop('disabled');
      DB.diagnostics.record('object:throw-refused', {
        reason: 'disabled'
      });
      return false;
    }
    const player = DB.world.player,
      orb = held(player);
    if (!orb) {
      player.held = null;
      return false;
    }
    const aim = G.unit(direction.x, direction.y);
    Object.assign(orb, pose(player, orb, aim), DB.motion.throwVelocity(aim), {
      ignorePlayerUntil: DB.world.time + 0.18
    });
    player.held = null;
    DB.diagnostics.record('object:thrown', {
      id: orb.id,
      x: orb.x,
      y: orb.y,
      vx: orb.vx,
      vy: orb.vy
    });
    DB.app.toast('Thrown');
    return true;
  }
  return {
    held,
    nearest,
    holdSlop,
    pose,
    grab,
    drop,
    throwHeld
  };
})();
