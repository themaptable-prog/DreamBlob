'use strict';

DB.motion = (() => {
  const G = DB.geometry;
  function aim(gesture) {
    const outward = (gesture.aimMode || DB.value('input.aimMode')) === 'outward';
    const dx = (gesture.x - gesture.sx) * (outward ? 1 : -1);
    const dy = (gesture.y - gesture.sy) * (outward ? 1 : -1);
    return {
      direction: G.unit(dx, dy),
      distance: Math.hypot(dx, dy) / DB.render.camera.scale
    };
  }
  function launchVelocity(distance, direction) {
    const power = DB.clamp(distance / DB.value('launch.distance'), 0, 1);
    const speed = power * DB.value('launch.speed');
    return {
      vx: direction.x * speed,
      vy: direction.y * speed,
      power
    };
  }
  function spinState(direction) {
    return {
      id: 'spin',
      remaining: DB.value('spin.duration'),
      direction: {
        ...direction
      },
      normal: null,
      surfaceId: null,
      rollSign: 0,
      sticky: DB.settings.get('spin.sticky')?.value ?? true,
      hasRolled: false,
      noGravity: DB.settings.get('spin.sticky')?.value ?? true
    };
  }
  function spinVelocity(body, mode) {
    if (!mode.sticky || mode.hasRolled && !mode.normal) return;
    const speed = DB.value('spin.speed');
    // A small inward velocity keeps contact probes stable on floors and walls.
    body.vx = mode.direction.x * speed - (mode.normal?.x || 0) * 6;
    body.vy = mode.direction.y * speed - (mode.normal?.y || 0) * 6;
  }
  function setSticky(body, mode, sticky) {
    if (mode.sticky === sticky) return;
    mode.sticky = sticky;
    if (!sticky) {
      body.vx = mode.direction.x * DB.value('spin.speed');
      body.vy = mode.direction.y * DB.value('spin.speed');
      mode.normal = null;
      mode.surfaceId = null;
      mode.hasRolled = true;
      mode.noGravity = false;
    }
  }
  function roll(body, mode, options = {}) {
    if (!mode.sticky) return null;
    const surfaces = options.items || DB.world.shapes();
    if (!body.contacts.length && mode.normal) {
      // Project back to the radius-offset contour, including convex vertices.
      const reach = DB.value('spin.speed') * (options.dt || 1 / 120) + 2;
      const candidates = surfaces.filter(item => item.kind === 'surface' && !item.broken && item.material !== 'hazard' && !(item.material === 'permeable' && DB.value('spin.strength') >= (item.strength || 1))).map(item => G.contact(body, item, reach)).filter(hit => hit && hit.depth >= -reach && (hit.item.material !== 'oneway' || hit.normal.y < -0.65)).sort((a, b) => Math.abs(a.depth) - Math.abs(b.depth));
      const support = candidates[0];
      if (support) {
        body.x += support.normal.x * support.depth;
        body.y += support.normal.y * support.depth;
        body.contacts = [support];
        body.grounded = support.normal.y < -0.65;
      }
    }
    if (!body.contacts.length) {
      mode.normal = null;
      mode.surfaceId = null;
      if (mode.hasRolled) mode.noGravity = false;
      return null;
    }
    if (!mode.normal && mode.hasRolled && Math.hypot(body.vx, body.vy) > 1) mode.direction = G.unit(body.vx, body.vy);
    const direction = mode.direction;
    // The face blocking travel wins over the face already being ridden.
    const blocking = body.contacts.map(contact => ({
      contact,
      opposition: -G.dot(direction, contact.normal)
    })).sort((a, b) => b.opposition - a.opposition);
    const hit = blocking[0].opposition > 0.15 ? blocking[0].contact : body.contacts.find(c => mode.normal && G.dot(c.normal, mode.normal) > 0.85) || body.contacts.find(c => c.normal.y < -0.65) || body.contacts[0];
    const normal = hit.normal;
    const tangent = {
      x: -normal.y,
      y: normal.x
    };
    const along = G.dot(direction, tangent);
    let sign;
    if (Math.abs(along) > 0.15) sign = Math.sign(along);else if (mode.rollSign) sign = mode.rollSign;else sign = tangent.y === 0 ? 1 : tangent.y < 0 ? 1 : -1;
    const changed = !mode.normal || G.dot(mode.normal, normal) < 0.85;
    const previousId = mode.surfaceId;
    mode.direction = {
      x: tangent.x * sign,
      y: tangent.y * sign
    };
    mode.rollSign = sign;
    mode.normal = {
      ...normal
    };
    mode.surfaceId = hit.item.id;
    mode.hasRolled = true;
    mode.noGravity = true;
    spinVelocity(body, mode);
    return changed ? {
      from: previousId,
      to: hit.item.id,
      normal: {
        ...normal
      },
      direction: {
        ...mode.direction
      }
    } : null;
  }
  function throwVelocity(direction) {
    return {
      vx: direction.x * DB.value('throw.speed'),
      vy: direction.y * DB.value('throw.speed')
    };
  }
  return {
    aim,
    launchVelocity,
    throwVelocity,
    spinState,
    spinVelocity,
    setSticky,
    roll
  };
})();
