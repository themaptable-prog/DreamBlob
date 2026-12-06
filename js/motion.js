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
      noGravity: true
    };
  }
  function spinVelocity(body, mode) {
    const speed = DB.value('spin.speed');
    // A small inward velocity keeps contact probes stable on floors and walls.
    body.vx = mode.direction.x * speed - (mode.normal?.x || 0) * 6;
    body.vy = mode.direction.y * speed - (mode.normal?.y || 0) * 6;
  }
  function roll(body, mode) {
    if (!body.contacts.length) {
      mode.normal = null;
      mode.surfaceId = null;
      return null;
    }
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
    roll
  };
})();
