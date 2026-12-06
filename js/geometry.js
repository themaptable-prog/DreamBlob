'use strict';

DB.geometry = (() => {
  const length = (x, y) => Math.hypot(x, y);
  const unit = (x, y) => {
    const d = length(x, y);
    return d > 1e-8 ? {
      x: x / d,
      y: y / d
    } : {
      x: 0,
      y: -1
    };
  };
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const rotate = (p, angle) => ({
    x: p.x * Math.cos(angle) - p.y * Math.sin(angle),
    y: p.x * Math.sin(angle) + p.y * Math.cos(angle)
  });
  const cache = new WeakMap();
  function rectangle(item) {
    return [{
      x: -item.w / 2,
      y: -item.h / 2
    }, {
      x: item.w / 2,
      y: -item.h / 2
    }, {
      x: item.w / 2,
      y: item.h / 2
    }, {
      x: -item.w / 2,
      y: item.h / 2
    }];
  }
  function localPoints(item) {
    if (item.shape === 'ellipse') {
      const count = Math.max(48, Math.min(160, Math.ceil(Math.max(item.w, item.h) / 5)));
      return Array.from({
        length: count
      }, (_, i) => ({
        x: Math.cos(i / count * Math.PI * 2) * item.w / 2,
        y: Math.sin(i / count * Math.PI * 2) * item.h / 2
      }));
    }
    const vertices = item.points || rectangle(item),
      result = [];
    for (let i = 0; i < vertices.length; i++) {
      const start = vertices[i],
        end = vertices[(i + 1) % vertices.length],
        edge = item.edges?.[i];
      result.push({
        ...start
      });
      if (!edge) continue;
      const bend = Math.hypot(edge.cx - (start.x + end.x) / 2, edge.cy - (start.y + end.y) / 2);
      const steps = Math.max(6, Math.min(64, Math.ceil(Math.sqrt(bend) * 2)));
      for (let j = 1; j < steps; j++) {
        const t = j / steps,
          u = 1 - t;
        result.push({
          x: u * u * start.x + 2 * u * t * edge.cx + t * t * end.x,
          y: u * u * start.y + 2 * u * t * edge.cy + t * t * end.y
        });
      }
    }
    return result;
  }
  function worldPoint(item, p) {
    const transform = item.transform || {};
    let x = p.x * (transform.scaleX ?? 1),
      y = p.y * (transform.scaleY ?? 1);
    x += (transform.shearX || 0) * y;
    y += (transform.shearY || 0) * x;
    const r = rotate({
      x,
      y
    }, item.rot || 0);
    return {
      x: item.x + r.x,
      y: item.y + r.y
    };
  }
  function localPoint(item, p) {
    const transform = item.transform || {},
      q = rotate({
        x: p.x - item.x,
        y: p.y - item.y
      }, -(item.rot || 0));
    q.y -= (transform.shearY || 0) * q.x;
    q.x -= (transform.shearX || 0) * q.y;
    return {
      x: q.x / (transform.scaleX ?? 1),
      y: q.y / (transform.scaleY ?? 1)
    };
  }
  function matrix(item) {
    const origin = worldPoint(item, {
        x: 0,
        y: 0
      }),
      x = worldPoint(item, {
        x: 1,
        y: 0
      }),
      y = worldPoint(item, {
        x: 0,
        y: 1
      });
    return {
      a: x.x - origin.x,
      b: y.x - origin.x,
      c: x.y - origin.y,
      d: y.y - origin.y
    };
  }
  function worldNormal(item, n) {
    const m = matrix(item);
    return unit(m.d * n.x - m.c * n.y, -m.b * n.x + m.a * n.y);
  }
  function localNormal(item, n) {
    const m = matrix(item);
    return unit(m.a * n.x + m.c * n.y, m.b * n.x + m.d * n.y);
  }
  function contour(item) {
    const key = [item.x, item.y, item.w, item.h, item.rot, item.shape, JSON.stringify(item.transform), JSON.stringify(item.points), JSON.stringify(item.edges)].join('|');
    const previous = cache.get(item);
    if (previous?.key === key) return previous;
    const points = localPoints(item).map(p => worldPoint(item, p));
    const area = points.reduce((sum, p, i) => {
      const next = points[(i + 1) % points.length];
      return sum + p.x * next.y - next.x * p.y;
    }, 0);
    const normals = points.map((p, i) => {
      const next = points[(i + 1) % points.length];
      const sign = area >= 0 ? 1 : -1;
      return unit((next.y - p.y) * sign, (p.x - next.x) * sign);
    });
    const entry = {
      key,
      points,
      normals,
      minX: Math.min(...points.map(p => p.x)),
      maxX: Math.max(...points.map(p => p.x)),
      minY: Math.min(...points.map(p => p.y)),
      maxY: Math.max(...points.map(p => p.y))
    };
    cache.set(item, entry);
    return entry;
  }
  const points = item => contour(item).points;
  const editVertices = item => (item.points || rectangle(item)).map(p => worldPoint(item, p));
  function animated(item, time) {
    const result = {
      x: item.x,
      y: item.y,
      rot: item.rot || 0,
      transform: {
        ...(item.transform || {})
      }
    };
    if (item.motion) {
      const f = (1 - Math.cos(time * Math.PI * 2 / item.motion.period + item.motion.phase)) / 2;
      result.x += item.motion.dx * f;
      result.y += item.motion.dy * f;
    }
    const a = item.animation;
    if (a) {
      const f = (1 - Math.cos(time * Math.PI * 2 / (a.period || 6) + (a.phase || 0))) / 2;
      result.x += (a.translateX || 0) * f;
      result.y += (a.translateY || 0) * f;
      result.rot += (a.rotate || 0) * f + (a.rotationSpeed || 0) * time;
      result.transform.scaleX = (item.transform?.scaleX ?? 1) * (1 + (a.resizeX || 0) * f);
      result.transform.scaleY = (item.transform?.scaleY ?? 1) * (1 + (a.resizeY || 0) * f);
      result.transform.shearX = (item.transform?.shearX || 0) + (a.shearX || 0) * f;
      result.transform.shearY = (item.transform?.shearY || 0) + (a.shearY || 0) * f;
      if (a.curve && item.edges) result.edges = item.edges.map(e => e ? {
        cx: e.cx,
        cy: e.cy + a.curve * f
      } : null);
    }
    return result;
  }
  function inside(p, poly) {
    let result = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i],
        b = poly[j];
      if (a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) result = !result;
    }
    return result;
  }
  function closest(p, a, b) {
    const x = b.x - a.x,
      y = b.y - a.y,
      t = DB.clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1);
    return {
      x: a.x + x * t,
      y: a.y + y * t
    };
  }
  function contact(body, surface, skin = 0, vertices = null) {
    const shape = vertices ? null : contour(surface);
    if (shape && (body.x + body.r + skin < shape.minX || body.x - body.r - skin > shape.maxX || body.y + body.r + skin < shape.minY || body.y - body.r - skin > shape.maxY)) return null;
    const poly = vertices || shape.points,
      isInside = inside(body, poly);
    let best = Infinity,
      hit;
    for (let i = 0; i < poly.length; i++) {
      const p = closest(body, poly[i], poly[(i + 1) % poly.length]);
      const d = length(body.x - p.x, body.y - p.y);
      if (d < best) {
        best = d;
        hit = {
          point: p,
          edge: i
        };
      }
    }
    if (!isInside && best > body.r + skin) return null;
    let normal = unit(body.x - hit.point.x, body.y - hit.point.y);
    if (isInside) normal = {
      x: -normal.x,
      y: -normal.y
    };
    if (best < 1e-6) {
      const a = poly[hit.edge],
        b = poly[(hit.edge + 1) % poly.length],
        mid = {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2
        };
      normal = unit(b.y - a.y, a.x - b.x);
      if (inside({
        x: mid.x + normal.x * 0.1,
        y: mid.y + normal.y * 0.1
      }, poly)) {
        normal.x *= -1;
        normal.y *= -1;
      }
    }
    return {
      ...hit,
      normal,
      depth: isInside ? body.r + best : body.r - best,
      item: surface
    };
  }
  function ray(origin, direction, surfaces, maxDistance, filter = () => true) {
    let best = null;
    for (const item of surfaces) {
      if (!filter(item)) continue;
      if (item.kind === 'anchor') {
        const dx = item.x - origin.x,
          dy = item.y - origin.y,
          t = dx * direction.x + dy * direction.y;
        if (t > 0 && t <= maxDistance && Math.abs(dx * direction.y - dy * direction.x) < 22 && (!best || t < best.distance)) best = {
          x: item.x,
          y: item.y,
          distance: t,
          item,
          normal: {
            x: -direction.x,
            y: -direction.y
          }
        };
        continue;
      }
      const poly = points(item);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length];
        const ex = b.x - a.x,
          ey = b.y - a.y;
        const denom = direction.x * ey - direction.y * ex;
        if (Math.abs(denom) < 1e-8) continue;
        const ax = a.x - origin.x,
          ay = a.y - origin.y;
        const t = (ax * ey - ay * ex) / denom,
          u = (ax * direction.y - ay * direction.x) / denom;
        if (t < 0 || t > maxDistance || u < 0 || u > 1 || best && t >= best.distance) continue;
        let normal = unit(ey, -ex);
        if (dot(normal, direction) > 0) normal = {
          x: -normal.x,
          y: -normal.y
        };
        best = {
          x: origin.x + direction.x * t,
          y: origin.y + direction.y * t,
          distance: t,
          item,
          normal
        };
      }
    }
    return best;
  }
  const bounds = item => {
    const p = points(item);
    return {
      minX: Math.min(...p.map(v => v.x)),
      maxX: Math.max(...p.map(v => v.x)),
      minY: Math.min(...p.map(v => v.y)),
      maxY: Math.max(...p.map(v => v.y))
    };
  };
  function validPolygon(poly) {
    let area = 0;
    const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length];
      area += a.x * b.y - b.x * a.y;
      if (length(a.x - b.x, a.y - b.y) < 0.01) return false;
      for (let j = i + 2; j < poly.length; j++) {
        if (i === 0 && j === poly.length - 1) continue;
        const c = poly[j],
          d = poly[(j + 1) % poly.length];
        if (cross(a, b, c) * cross(a, b, d) < -1e-8 && cross(c, d, a) * cross(c, d, b) < -1e-8) return false;
      }
    }
    return Math.abs(area) > 16;
  }
  return {
    length,
    unit,
    dot,
    rotate,
    points,
    localPoints,
    contour,
    editVertices,
    worldPoint,
    localPoint,
    worldNormal,
    localNormal,
    animated,
    inside,
    closest,
    contact,
    ray,
    bounds,
    validPolygon
  };
})();
