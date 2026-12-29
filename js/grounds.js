'use strict';

DB.grounds = (() => {
  const surface = (id, x, y, w, h, extra = {}) => ({
    id,
    kind: 'surface',
    x,
    y,
    w,
    h,
    rot: 0,
    material: 'solid',
    grip: .45,
    ...extra
  });
  function polygon(id, vertices, extra = {}) {
    const xs = vertices.map(p => p[0]),
      ys = vertices.map(p => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2,
      y = (Math.min(...ys) + Math.max(...ys)) / 2;
    return surface(id, x, y, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), {
      points: vertices.map(p => ({
        x: p[0] - x,
        y: p[1] - y
      })),
      ...extra
    });
  }
  function ground(id, top, bottom, curves = {}) {
    const shape = polygon(id, [...top, [top.at(-1)[0], bottom], [top[0][0], bottom]]);
    shape.edges = shape.points.map((_, i) => curves[i] ? {
      cx: curves[i][0] - shape.x,
      cy: curves[i][1] - shape.y
    } : null);
    return shape;
  }
  const marker = (id, kind, x, y) => ({
    id,
    kind,
    x,
    y: y - 44,
    w: 38,
    h: 80,
    rot: 0
  });
  const orb = (id, x, y) => ({
    id,
    kind: 'orb',
    x,
    y: y - 24,
    w: 34,
    h: 34,
    rot: 0
  });
  const anchor = (id, x, y) => ({
    id,
    kind: 'anchor',
    x,
    y,
    w: 24,
    h: 24,
    rot: 0
  });
  const label = (level, x, y, text) => level.labels.push({
    x,
    y,
    text,
    color: '#85b8f6aa'
  });
  const checkpoint = (level, id, x, y) => level.items.push(marker(id, 'checkpoint', x, y));
  function create(n, title, direction, width, height, hint) {
    return {
      id: 'course-' + n,
      name: String(n).padStart(2, '0') + ' · ' + title,
      direction,
      difficulty: n === 10 ? 'Medium' : n < 3 ? 'Easy' : 'Easy–medium',
      width,
      height,
      spawn: {
        x: 200,
        y: 200
      },
      background: '#0a0c14',
      hint,
      items: [],
      labels: []
    };
  }
  function upperRoute(level, id, x, y, width, style) {
    const p = level.items;
    p.push(surface(id + '-perch-a', x + width * .24, y - 470, 250, 32), surface(id + '-perch-b', x + width * .67, y - 650, 300, 32), anchor(id + '-anchor', x + width * .48, y - 890));
    if (style > 1) p.push(surface(id + '-shuttle', x + width * .39, y - 520, 180, 28, {
      motion: {
        dx: width * .16,
        dy: -140,
        period: 6 + style,
        phase: 0
      }
    }));
  }
  function horizontal(n, title, oldW, oldH, style, reverse = false) {
    const width = oldW * 6,
      height = Math.max(2200, oldH * 2),
      span = (width - 400) / 6,
      base = height - 570;
    const level = create(n, title, reverse ? 'Across ←' : 'Across →', width, height, 'Six connected districts. Follow the arrows, explore the upper routes, and use the checkpoint flags. Reach the far gate.');
    level.spawn = {
      x: 180,
      y: base - 60
    };
    const names = style === 0 ? ['THE LONG MEADOW', 'RISING STONES', 'THE CUTTING', 'CURVED BANKS', 'LOW TUNNELS', 'HOME STRETCH'] : style === 1 ? ['STEPPING STONES', 'WIDER HOPS', 'THE MOVING CROSSING', 'HIGH AND LOW', 'LONG BRIDGES', 'THE LAST LEAPS'] : style === 2 ? ['ROUND THE BEND', 'THE WAVE GARDEN', 'THE LOW BOWL', 'FLOATING ISLANDS', 'THE HIGH ARCHES', 'ROLLING HOME'] : style === 3 ? ['THE RETURN PATH', 'OVER THE RIDGE', 'THE UNDERPASS', 'THE WINDING BANK', 'THE MOVING LEDGES', 'THE LAST TURN'] : ['THE CLIMB', 'THE BROKEN BRIDGE', 'THE CURVE GARDEN', 'THE HIGH TRAVERSE', 'THE SPLASH CHAMBER', 'THE FINAL CROSSING'];
    // A continuous recovery floor stays inside the enclosing room.
    level.items.push(surface('recovery-floor', width / 2, height - 75, width, 150));
    for (let bay = 0; bay < 6; bay++) {
      const x = 200 + bay * span,
        end = x + span,
        id = 'district-' + bay;
      const type = style === 4 ? [0, 1, 2, 3, 4, 1][bay] : style;
      label(level, x + 80, base - 270, bay + 1 + ' / 6 · ' + names[bay] + ' →');
      const checkpointX = end - 140;
      if (type === 1) {
        const count = 5,
          spacing = span / count,
          gap = bay === 0 ? 70 : 90 + bay * 8;
        for (let j = 0; j < 3; j++) {
          const start = x + j * spacing,
            finish = x + (j + 1) * spacing - gap;
          const lift = j % 2 * 55;
          level.items.push(surface(id + '-stone-' + j, (start + finish) / 2, base - lift + 30, finish - start, 60));
        }
        level.items.push(ground(id + '-recovery-ramp', [[end - 850, height - 150], [end - 150, base], [end, base]], height));
        if (bay >= 2) level.items.push(surface(id + '-ferry', x + spacing * 2 - gap / 2, base - 20, gap + 30, 24, {
          motion: {
            dx: 0,
            dy: -110,
            period: 5 + bay * .4,
            phase: 0
          }
        }));
        label(level, x + spacing, base - 160, 'HOP THE GAPS · THE LOWER FLOOR CATCHES YOU');
      } else if (type === 2) {
        const top = [[x, base], [x + span * .12, base], [x + span * .38, base], [x + span * .66, base], [x + span * .9, base], [end, base]];
        level.items.push(ground(id + '-waves', top, height - 150, {
          1: [x + span * .25, base - 420 - bay % 2 * 100],
          2: [x + span * .52, base + 240],
          3: [x + span * .78, base - 340]
        }));
      } else if (type === 4) {
        level.items.push(ground(id + '-descent', [[x, base], [x + span * .22, base], [x + span * .22, base + 150], [x + span * .52, base + 150], [x + span * .52, base + 300], [x + span * .75, base + 300], [x + span * .75, base], [end, base]], height - 150));
        level.items.push(orb(id + '-splash-a', x + span * .57, base + 300), orb(id + '-splash-b', x + span * .67, base + 300));
        label(level, x + span * .28, base - 130, 'DETACH · DROP · SWIPE DOWN TO SLAM');
      } else {
        const hill = type === 3 ? 310 : 120 + bay * 35;
        const top = [[x, base], [x + span * .18, base], [x + span * .18, base - hill], [x + span * .38, base - hill], [x + span * .55, base - 70], [x + span * .7, base - 70], [x + span * .7, base], [end, base]];
        level.items.push(ground(id + '-bank', top, height - 150, {
          3: [x + span * .46, base - hill - 90]
        }));
        if (type === 3 || bay === 4) {
          level.items.push(surface(id + '-low-roof', x + span * .81, base - 170, span * .16, 40));
          label(level, x + span * .71, base - 330, 'UNDER OR OVER');
        }
      }
      if (bay < 5) checkpoint(level, id + '-checkpoint', checkpointX, base);
      upperRoute(level, id, x, base, span, style);
    }
    // Join the starting and final aprons to the route, away from the outer walls.
    level.items.push(surface('start-apron', 100, base + 30, 200, 60), surface('goal-apron', width - 100, (base + height) / 2, 200, height - base));
    level.items.push(marker('finish', 'goal', width - 150, base));
    if (reverse) {
      level.spawn.x = width - level.spawn.x;
      for (const item of level.items) {
        item.x = width - item.x;
        item.rot = -(item.rot || 0);
        if (item.points) for (const p of item.points) p.x = -p.x;
        if (item.edges) for (const e of item.edges) if (e) e.cx = -e.cx;
        if (item.motion) item.motion.dx = -item.motion.dx;
      }
      for (const area of level.labels) {
        area.x = width - area.x - 260;
        area.text = area.text.replaceAll('→', '←');
      }
    }
    return level;
  }
  function ramp(id, startX, endX, startY, endY, curve = 0, turn = 0) {
    const sign = Math.sign(endX - startX),
      flat = 400;
    const top = [[startX, startY], [startX + sign * flat, startY], [endX - sign * flat, endY], [endX, endY]];
    const outline = turn ? [[startX, startY], [startX + sign * flat, startY], [endX - sign * flat, endY], [endX - sign * 110, endY], [endX - sign * 110, endY - turn], [endX + sign * 110, endY - turn], [endX + sign * 110, endY + 55], [endX - sign * flat, endY + 55], [startX + sign * flat, startY + 55], [startX, startY + 55]] : [...top, ...[...top].reverse().map(([x, y]) => [x, y + 55])];
    const item = polygon(id, outline);
    if (curve) item.edges = item.points.map((_, i) => i === 1 ? {
      cx: (startX + endX) / 2 - item.x,
      cy: (startY + endY) / 2 + curve - item.y
    } : null);
    return item;
  }
  function vertical(n, title, oldW, oldH, down, style) {
    const width = oldW * 2,
      height = oldH * 6;
    const level = create(n, title, down ? 'Down ↓ · switchbacks' : 'Up ↑ · switchbacks', width, height, down ? 'Descend six winding tiers. At an end, tap to release sticky movement and step off onto the lower landing. Reverse direction at each flag.' : 'Climb six winding tiers. Keep steering to climb the turn blocks; reverse direction at each checkpoint flag. The anchors and lifts offer shortcuts.');
    const turns = 6,
      step = (height - 1080) / turns,
      connector = 160;
    let y = down ? 280 : height - 260;
    level.spawn = {
      x: 230,
      y: y - 60
    };
    for (let row = 0; row < turns; row++) {
      const right = row % 2 === 0,
        id = 'tier-' + row;
      const margin = !down && row > 0 ? 510 : 180;
      const startX = right ? margin : width - margin;
      const endX = right ? width - 350 : 350;
      const endY = y + (down ? 1 : -1) * (step - connector);
      level.items.push(ramp(id + '-path', startX, endX, y, endY, style === 2 ? -80 : 0, !down && row < turns - 1 ? 160 : 0));
      label(level, Math.min(startX, endX) + 150, Math.min(y, endY) - 150, row + 1 + ' / 6 · ' + (down ? 'DESCENT' : 'ASCENT') + ' ' + (right ? '→' : '←'));
      const sign = right ? 1 : -1;
      if (row < turns - 1) {
        if (!down) {
          // The turn is part of the same contour as its ramp.
          y = endY - 160;
          checkpoint(level, id + '-checkpoint', endX + sign * 65, y);
          label(level, endX - 180, y - 120, 'TURN ' + (right ? '←' : '→') + ' · NEXT TIER');
        } else {
          y = endY + 160;
          checkpoint(level, id + '-checkpoint', right ? width - 230 : 230, y);
          label(level, endX - 160, endY - 125, 'TAP TO LET GO · DROP ' + (right ? '↘' : '↙'));
        }
      }
      const midX = (startX + endX) / 2,
        midY = level.items.find(i => i.id === id + '-path').y;
      level.items.push(anchor(id + '-anchor', midX, Math.min(y, endY) - 340));
      if (style > 0) level.items.push(surface(id + '-lift', midX + (right ? 300 : -300), midY - 550, 220, 28, {
        motion: {
          dx: right ? 160 : -160,
          dy: down ? -100 : -180,
          period: 7 + row * .5,
          phase: 0
        }
      }));
      if (style === 2) level.items.push(surface(id + '-oval', midX + (right ? -340 : 340), midY - 600, 280, 110, {
        shape: 'ellipse'
      }));
      if (down) {
        level.items.push(orb(id + '-orb', endX - sign * 110, endY));
      }
      if (row === turns - 1) {
        level.items.push(marker('finish', 'goal', endX - sign * 80, endY));
        label(level, endX - 190, endY - 160, 'THE FINAL GATE');
      }
    }
    return level;
  }
  function campaign() {
    return [horizontal(1, 'The long meadow', 1450, 850, 0), horizontal(2, 'The stepping fields', 1700, 900, 1), vertical(3, 'The winding ascent', 1450, 1500, false, 0), vertical(4, 'The deep terraces', 1600, 1650, true, 0), horizontal(5, 'The ripple gardens', 1900, 1100, 2), vertical(6, 'The cloudworks', 1700, 1700, false, 1), horizontal(7, 'The long way home', 1700, 1200, 3, true), vertical(8, 'The round tower', 1750, 1600, false, 2), vertical(9, 'The rain chambers', 1500, 1900, true, 2), horizontal(10, 'The grand circuit', 2600, 1600, 4)];
  }
  return {
    campaign
  };
})();
