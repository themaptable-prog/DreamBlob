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
  function points(item) {
    const local = item.points || [{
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
    return local.map(p => {
      const r = rotate(p, item.rot || 0);
      return {
        x: item.x + r.x,
        y: item.y + r.y
      };
    });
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
    const poly = vertices || points(surface),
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
    inside,
    closest,
    contact,
    ray,
    bounds,
    validPolygon
  };
})();
