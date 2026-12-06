'use strict';

DB.surfaceControl = (() => {
  const G = DB.geometry;
  function attached(player = DB.world.player) {
    if (!player || player.manualDetach) return false;
    return !!player.attachment || !!player.adhesion || player.mode?.id === 'spin' && player.mode.sticky && !!player.mode.normal;
  }
  function airborne(player = DB.world.player) {
    return !!player && !player.grounded && !attached(player);
  }
  function nearest(player = DB.world.player) {
    if (!player || !DB.enabled('attach')) return null;
    const reach = DB.value('surface.reach');
    return DB.world.shapes().filter(item => item.material !== 'hazard').map(item => G.contact(player, item, reach)).filter(hit => hit && (hit.item.material !== 'oneway' || hit.normal.y < -0.65)).filter(hit => {
      const distance = Math.hypot(hit.point.x - player.x, hit.point.y - player.y);
      const obstruction = G.ray(player, G.unit(hit.point.x - player.x, hit.point.y - player.y), DB.world.shapes(), distance, item => item.id !== hit.item.id && item.material !== 'oneway');
      return !obstruction || obstruction.distance >= distance - 1;
    }).sort((a, b) => Math.abs(a.depth) - Math.abs(b.depth))[0] || null;
  }
  function release(player = DB.world.player, reason = 'action', push = false) {
    const normal = player.attachment?.normal || player.contacts[0]?.normal;
    player.attachment = null;
    player.walkSurface = null;
    player.adhesion = false;
    player.reach = null;
    if (push) {
      player.manualDetach = true;
      player.detach = 0.25;
      if (normal) {
        player.x += normal.x * 2;
        player.y += normal.y * 2;
        player.vx += normal.x * 45;
        player.vy += normal.y * 45;
      }
      player.contacts = [];
      player.grounded = false;
    }
    DB.diagnostics.record('surface:released', {
      reason
    });
  }
  function engage(player, hit) {
    player.manualDetach = false;
    player.detach = 0;
    player.vx = player.vy = 0;
    player.attachment = {
      surfaceId: hit.item.id,
      normal: {
        ...hit.normal
      },
      local: G.localPoint(hit.item, hit.point),
      localNormal: G.localNormal(hit.item, hit.normal),
      pullRemaining: DB.value('surface.pullTime')
    };
    player.reach = {
      normal: {
        ...hit.normal
      },
      started: DB.world.time,
      duration: 0.25
    };
    player.adhesion = true;
    DB.diagnostics.record('surface:engaged', {
      id: hit.item.id,
      normal: hit.normal
    });
  }
  function before(player, dt) {
    const state = player.attachment;
    if (!state) return;
    const surface = DB.world.items.find(item => item.id === state.surfaceId && !item.broken);
    if (!surface || !DB.enabled('attach')) {
      release(player, 'surface unavailable');
      return;
    }
    if (state.pullRemaining <= 0) return;
    const point = G.worldPoint(surface, state.local);
    state.normal = G.worldNormal(surface, state.localNormal || G.localNormal(surface, state.normal));
    const target = {
      x: point.x + state.normal.x * player.r,
      y: point.y + state.normal.y * player.r
    };
    const k = Math.min(1, dt / state.pullRemaining);
    player.x += (target.x - player.x) * k;
    player.y += (target.y - player.y) * k;
    state.pullRemaining = Math.max(0, state.pullRemaining - dt);
    player.vx = player.vy = 0;
    player.adhesion = true;
  }
  function after(player) {
    const state = player.attachment;
    if (!state || state.pullRemaining > 0) return;
    const hit = player.contacts.find(c => c.item.id === state.surfaceId) || player.contacts[0];
    if (!hit) {
      release(player, 'left surface');
      return;
    }
    state.surfaceId = hit.item.id;
    state.normal = {
      ...hit.normal
    };
    state.local = G.localPoint(hit.item, hit.point);
    state.localNormal = G.localNormal(hit.item, hit.normal);
  }
  return {
    attached,
    airborne,
    nearest,
    release,
    engage,
    before,
    after
  };
})();
