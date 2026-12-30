'use strict';

DB.surfacePaths = (() => {
  const G = DB.geometry;
  const tangent = normal => ({
    x: -normal.y,
    y: normal.x
  });
  function allowed(normal, spin = false) {
    if (spin) return true;
    if (Math.abs(normal.x) > .65 && !DB.value('move.wall')) return false;
    if (normal.y > .65 && !DB.value('move.ceiling')) return false;
    return true;
  }
  function usable(item, spin = false) {
    return item.kind === 'surface' && !item.broken && item.material !== 'hazard' && !(spin && item.material === 'permeable' && DB.value('spin.strength') >= (item.strength || 1));
  }
  function pick(body, state) {
    if (!body.contacts.length) return null;
    const direction = state.direction || G.unit(body.vx, body.vy);
    const blocked = body.contacts.map(hit => ({
      hit,
      score: -G.dot(direction, hit.normal)
    })).sort((a, b) => b.score - a.score);
    return blocked[0].score > .15 ? blocked[0].hit : body.contacts.find(hit => state.normal && G.dot(hit.normal, state.normal) > .85) || body.contacts.find(hit => hit.normal.y < -.65) || body.contacts[0];
  }
  function beginBridge(body, state, items, speed, dt, spin) {
    const limit = DB.value('move.gap');
    if (limit <= 0 || speed < 5 || !state.normal || state.bridge) return false;
    const support = body.contacts.find(c => c.item.id === state.surfaceId) || body.contacts[0];
    if (!support) return false;
    const contour = G.contour(support.item),
      edge = support.edge || 0;
    const a = contour.points[edge],
      b = contour.points[(edge + 1) % contour.points.length];
    const direction = state.direction;
    const end = G.dot({
      x: b.x - a.x,
      y: b.y - a.y
    }, direction) > 0 ? b : a;
    // Tessellated curves have many internal vertices that are not gaps.
    const nextEdge = (edge + (end === b ? 1 : -1) + contour.points.length) % contour.points.length;
    if (G.dot(contour.normals[edge], contour.normals[nextEdge]) > .75) return false;
    const remaining = G.dot({
      x: end.x - support.point.x,
      y: end.y - support.point.y
    }, direction);
    if (remaining > Math.max(body.r * .55, speed * dt + 2)) return false;
    let best = null;
    for (const item of items) {
      if (item.id === support.item.id || !usable(item, spin)) continue;
      const target = G.contour(item);
      for (let i = 0; i < target.points.length; i++) {
        const normal = target.normals[i];
        if (G.dot(normal, state.normal) < .65 || !allowed(normal, spin) || item.material === 'oneway' && normal.y > -.65) continue;
        const point = G.closest(end, target.points[i], target.points[(i + 1) % target.points.length]);
        const delta = {
            x: point.x - end.x,
            y: point.y - end.y
          },
          gap = Math.hypot(delta.x, delta.y),
          forward = G.dot(delta, direction);
        if (gap < 2 || gap > limit || forward < 2 || forward / gap < .5) continue;
        const score = gap + (1 - G.dot(normal, state.normal)) * 20;
        if (!best || score < best.score) best = {
          item,
          point,
          normal,
          score
        };
      }
    }
    if (!best) return false;
    const from = {
      x: body.x - state.normal.x * body.r,
      y: body.y - state.normal.y * body.r
    };
    state.bridge = {
      fromId: support.item.id,
      toId: best.item.id,
      from: G.localPoint(support.item, from),
      to: G.localPoint(best.item, best.point),
      fromNormal: G.localNormal(support.item, state.normal),
      toNormal: G.localNormal(best.item, best.normal),
      sense: Math.sign(G.dot(state.direction, tangent(state.normal))) || 1,
      progress: 0
    };
    return true;
  }
  function advance(body, state, items, speed, dt, spin = false) {
    const bridge = state.bridge;
    if (!bridge) return false;
    const from = items.find(i => i.id === bridge.fromId && !i.broken),
      to = items.find(i => i.id === bridge.toId && !i.broken);
    if (!from || !to) {
      state.bridge = null;
      return false;
    }
    const a = G.worldPoint(from, bridge.from),
      b = G.worldPoint(to, bridge.to);
    const na = G.worldNormal(from, bridge.fromNormal),
      nb = G.worldNormal(to, bridge.toNormal);
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    if (distance > DB.value('move.gap') + body.r * 2 || !allowed(nb, spin)) {
      state.bridge = null;
      return false;
    }
    const path = G.unit(b.x - a.x, b.y - a.y),
      travel = G.dot(state.direction, path) < -.1 ? -1 : 1;
    bridge.progress = DB.clamp(bridge.progress + travel * Math.max(0, speed) * dt / Math.max(1, distance), 0, 1);
    const t = bridge.progress,
      normal = G.unit(na.x * (1 - t) + nb.x * t, na.y * (1 - t) + nb.y * t);
    const point = {
      x: a.x * (1 - t) + b.x * t,
      y: a.y * (1 - t) + b.y * t
    };
    const next = {
      x: point.x + normal.x * body.r,
      y: point.y + normal.y * body.r,
      r: body.r
    };
    const obstruction = items.some(item => item.id !== from.id && item.id !== to.id && usable(item, spin) && (G.contact(next, item)?.depth || 0) > 1);
    if (obstruction) {
      state.bridge = null;
      return false;
    }
    body.x = next.x;
    body.y = next.y;
    body.grounded = normal.y < -.65;
    body.adhesion = true;
    state.normal = normal;
    state.surfaceId = t < .5 ? from.id : to.id;
    state.direction = {
      x: path.x * travel,
      y: path.y * travel
    };
    body.contacts = [{
      item: t < .5 ? from : to,
      point,
      normal,
      depth: 0,
      edge: 0
    }];
    if (t >= 1 || t <= 0) {
      const destination = t >= 1 ? to : from,
        destinationNormal = t >= 1 ? nb : na;
      state.bridge = null;
      state.surfaceId = destination.id;
      state.normal = destinationNormal;
      const tx = tangent(destinationNormal),
        sense = (bridge.sense || state.rollSign || state.sense || 1) * (t >= 1 ? 1 : -1);
      state.direction = {
        x: tx.x * sense,
        y: tx.y * sense
      };
      const hit = G.contact(body, destination, 1);
      if (hit) body.contacts = [hit];
    }
    body.vx = state.direction.x * speed;
    body.vy = state.direction.y * speed;
    return true;
  }
  function follow(body, state, items, speed, dt, spin = false) {
    if (state.bridge && advance(body, state, items, speed, dt, spin)) return true;
    if (beginBridge(body, state, items, speed, dt, spin)) return true;
    if (!body.contacts.length && state.normal) {
      const reach = speed * dt + 2;
      const candidates = items.filter(item => usable(item, spin)).map(item => G.contact(body, item, reach)).filter(hit => hit && allowed(hit.normal, spin) && (hit.item.material !== 'oneway' || hit.normal.y < -.65)).sort((a, b) => Math.abs(a.depth) - Math.abs(b.depth));
      const hit = candidates[0];
      if (hit) {
        body.x += hit.normal.x * hit.depth;
        body.y += hit.normal.y * hit.depth;
        body.contacts = [hit];
        body.grounded = hit.normal.y < -.65;
      }
    }
    return false;
  }
  function drive(body, input, dt) {
    if (!DB.value('move.sticky') || body.manualDetach || body.detach > 0) return false;
    let state = body.walkSurface;
    if (!state && body.contacts.length) state = body.walkSurface = {
      normal: null,
      surfaceId: null,
      sense: 1,
      drive: null,
      direction: G.unit(body.vx || input.x, body.vy || input.y),
      speed: 0
    };
    if (!state) return false;
    const hit = state.bridge ? body.contacts[0] : pick(body, state);
    if (!hit || !allowed(hit.normal) || hit.item.material === 'bounce' && body.vy < -30) {
      body.walkSurface = null;
      return false;
    }
    state.normal = {
      ...hit.normal
    };
    state.surfaceId = hit.item.id;
    const tx = tangent(state.normal),
      magnitude = Math.min(1, Math.hypot(input.x, input.y));
    let analog = 0;
    if (magnitude > .02) {
      const direct = input.x * tx.x + input.y * tx.y;
      if (!state.drive) {
        state.sense = Math.sign(direct) || 1;
        state.drive = G.unit(input.x, input.y);
      }
      const along = input.x * state.drive.x + input.y * state.drive.y;
      if (Math.abs(along) > .15) analog = along * state.sense;else {
        analog = direct;
        if (Math.abs(direct) > .2) {
          state.drive = G.unit(input.x, input.y);
          state.sense = Math.sign(direct);
        }
      }
    }
    const speed = state.normal.y < -.65 ? DB.value('move.speed') : DB.value('move.crawl');
    const grip = hit.item.material === 'ice' ? .02 : hit.item.grip ?? .45;
    const current = body.vx * tx.x + body.vy * tx.y,
      target = analog * speed;
    const velocity = current + DB.clamp(target - current, -DB.value('move.accel') * Math.max(.03, grip) * dt, DB.value('move.accel') * Math.max(.03, grip) * dt);
    if (Math.abs(velocity) > .02) {
      state.travelSense = Math.sign(velocity);
      state.direction = {
        x: tx.x * Math.sign(velocity),
        y: tx.y * Math.sign(velocity)
      };
    }
    state.speed = Math.abs(velocity);
    body.vx = tx.x * velocity - state.normal.x * 6;
    body.vy = tx.y * velocity - state.normal.y * 6;
    body.adhesion = true;
    return true;
  }
  function followWalk(body, dt) {
    const state = body.walkSurface;
    if (!state || body.manualDetach || !DB.value('move.sticky')) return;
    const movingBridge = follow(body, state, DB.world.shapes(), state.speed, dt);
    if (movingBridge) return;
    const hit = pick(body, state);
    if (!hit || !allowed(hit.normal)) {
      body.walkSurface = null;
      body.adhesion = false;
      return;
    }
    state.normal = {
      ...hit.normal
    };
    state.surfaceId = hit.item.id;
    const tx = tangent(state.normal),
      sense = state.travelSense || state.sense;
    state.direction = {
      x: tx.x * sense,
      y: tx.y * sense
    };
    body.adhesion = true;
    body.vx = state.direction.x * state.speed - hit.normal.x * 6;
    body.vy = state.direction.y * state.speed - hit.normal.y * 6;
  }
  return {
    allowed,
    pick,
    follow,
    drive,
    followWalk
  };
})();
