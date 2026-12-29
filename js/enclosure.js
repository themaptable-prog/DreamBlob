'use strict';

DB.enclosure = (() => {
  const prefix = '@room/';
  function walls(level) {
    const w = level.width,
      h = level.height,
      t = 160;
    return [['ceiling', w / 2, -t / 2, w + t * 2, t], ['floor', w / 2, h + t / 2, w + t * 2, t], ['left', -t / 2, h / 2, t, h + t * 2], ['right', w + t / 2, h / 2, t, h + t * 2]].map(([side, x, y, w, h]) => ({
      id: prefix + side,
      kind: 'surface',
      boundary: true,
      x,
      y,
      w,
      h,
      rot: 0,
      material: 'solid',
      grip: 0.45
    }));
  }
  function contain(body, level) {
    const r = Math.max(1, body.r || body.w / 2 || 19);
    const x = DB.clamp(body.x, r, level.width - r);
    const y = DB.clamp(body.y, r, level.height - r);
    const moved = x !== body.x || y !== body.y;
    if (body.x < r && body.vx < 0 || body.x > level.width - r && body.vx > 0) body.vx = 0;
    if (body.y < r && body.vy < 0 || body.y > level.height - r && body.vy > 0) body.vy = 0;
    body.x = x;
    body.y = y;
    return moved;
  }
  return {
    prefix,
    walls,
    contain
  };
})();
