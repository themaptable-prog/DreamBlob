'use strict';

DB.wreck = (() => {
  // A room occupies one map cell. Links are bidirectional, with explicit landings at both ends.
  const rooms = [],
    links = [];
  const room = (id, name, col, row, art, width, floor = 540, shade = .12) => {
    const r = {
      id,
      name,
      col,
      row,
      art,
      width,
      height: floor + 180,
      floor,
      shade,
      stage: 'drift',
      spawn: {
        x: 146,
        y: floor - 22
      },
      background: '#101b26',
      items: [],
      life: [],
      doors: []
    };
    rooms.push(r);
    function rock(x, y, w, h, extra = {}) {
      const item = {
        id: id + '-' + r.items.length,
        kind: 'surface',
        x: x + w / 2,
        y: y + h / 2,
        w,
        h,
        rot: 0,
        material: 'solid',
        grip: .55,
        ...extra
      };
      r.items.push(item);
      return item;
    }
    rock(-10, floor, width + 20, 200, {
      deck: true
    });
    const roof = (x, len, gap = 130, extra = {}) => rock(x, -12, len, floor - gap + 12, {
      soffit: true,
      ...extra
    });
    const step = (x, len, h, extra = {}) => rock(x, floor - h, len, h + 15, extra);
    const ledge = (x, len, h, extra = {}) => rock(x, floor - h, len, 32, extra);
    const life = (type, x, h = 20, props = {}) => r.life.push({
      type,
      x,
      y: floor - h,
      id: id + '-' + type + '-' + r.life.length,
      ...props
    });
    const anchor = (x, h) => r.items.push({
      kind: 'anchor',
      id: 'ring-' + x,
      x,
      y: floor - h,
      w: 24,
      h: 24,
      rot: 0
    });
    const ball = x => r.items.push({
      kind: 'orb',
      id: 'orb-' + x,
      x,
      y: floor - 25,
      w: 34,
      h: 34,
      rot: 0
    });
    const pinch = (x, len) => roof(x, len, 22, {
      pinch: true
    });
    const ferry = (x, h, dy, dx = 0) => ledge(x, 180, h, {
      motion: {
        dx,
        dy: -dy,
        period: 5.5,
        phase: 0
      }
    });
    const hill = (x, w, h) => rock(x, floor - h, w, h + 12, {
      points: [{
        x: -w / 2,
        y: (h - 12) / 2
      }, {
        x: w / 2,
        y: (h - 12) / 2
      }, {
        x: w / 2,
        y: (h + 12) / 2
      }, {
        x: -w / 2,
        y: (h + 12) / 2
      }],
      edges: [{
        cx: 0,
        cy: (h - 12) / 2 - 2 * h
      }, null, null, null]
    });
    return {
      roof,
      step,
      ledge,
      life,
      anchor,
      ball,
      pinch,
      ferry,
      hill
    };
  };
  {
    const {
      roof,
      life,
      hill,
      pinch,
      step
    } = room('wake', 'The first breath', 0, 2, 0, 2240);
    roof(510, 310);
    hill(830, 360, 72);
    roof(1220, 280, 136);
    pinch(1500, 164);
    step(1830, 150, 72);
    life('moth', 315, 124);
    life('source', 1020, 94);
    life('grazer', 1330);
    life('cradle', 225, 10);
  }
  {
    const {
      roof,
      step,
      life,
      ball,
      anchor
    } = room('weave', 'The woven hull', 1, 2, 0, 2550);
    roof(0, 440);
    step(530, 280, 155);
    anchor(740, 330);
    roof(930, 520, 136);
    ball(1030);
    life('crawler', 744, 176);
    step(1560, 90, 104, {
      material: 'breakable',
      strength: 1
    });
    roof(1870, 680);
    life('grazer', 2180);
  }
  {
    const {
      roof,
      life,
      ferry,
      ledge,
      anchor
    } = room('court', 'Court of falling water', 2, 2, 0, 2030, 870);
    roof(0, 380);
    roof(1650, 380);
    ferry(490, 90, 300);
    ledge(825, 390, 395);
    anchor(1010, 625);
    life('source', 1400);
    life('moth', 1130, 495);
    life('cradle', 770, 8);
  }
  {
    const {
      roof,
      step,
      life,
      pinch,
      ledge
    } = room('hollow', 'The abandoned nursery', 0, 1, 0, 2300);
    roof(0, 500);
    pinch(500, 220);
    step(900, 160, 145);
    ledge(1120, 260, 225);
    life('source', 805);
    life('grazer', 1500);
    roof(1570, 730, 134);
    life('crawler', 1910);
  }
  {
    const {
      roof,
      life,
      ledge,
      step,
      anchor
    } = room('loft', 'The seed keeper', 0, 0, 0, 1910, 690);
    roof(0, 390);
    step(480, 200, 100);
    ledge(805, 370, 245);
    anchor(955, 485);
    life('keeper', 995, 285, {
      key: 'seed'
    });
    life('source', 725);
    roof(1310, 600);
    life('bot', 1580, 50);
  }
  {
    const {
      roof,
      life,
      step,
      ferry
    } = room('vent', 'The bellows', 1, 1, 1, 2360, 610);
    roof(0, 420);
    step(555, 180, 100, {
      material: 'bounce'
    });
    ferry(805, 120, 165, 180);
    life('bot', 1180, 54);
    roof(1390, 970);
    life('crawler', 1910);
  }
  {
    const {
      roof,
      life,
      hill,
      ledge,
      pinch
    } = room('cistern', 'The rain collector', 1, 0, 0, 2510);
    roof(0, 390);
    hill(410, 670, 156);
    life('source', 1210);
    ledge(1340, 300, 180);
    roof(1660, 850, 128);
    pinch(1800, 245);
    life('moth', 2220, 68);
  }
  {
    const {
      roof,
      life,
      step,
      ledge,
      anchor
    } = room('bell', 'The silent bell', 2, 1, 1, 2050, 850, .27);
    roof(0, 410);
    step(510, 160, 130);
    ledge(770, 450, 325);
    anchor(810, 515);
    life('wisp', 1360, 108);
    roof(1580, 470);
    life('source', 707);
  }
  {
    const {
      roof,
      life,
      ball,
      step
    } = room('relay', 'The sunken lens', 2, 0, 1, 2260, 550, .48);
    roof(0, 620);
    ball(365);
    life('crawler', 505);
    step(750, 180, 87);
    life('lens', 1260, 88, {
      key: 'sun'
    });
    life('moth', 1050, 99);
    roof(1420, 840, 136);
  }
  {
    const {
      roof,
      life,
      pinch,
      step,
      anchor
    } = room('kiln', 'The casting room', 3, 0, 1, 2580);
    roof(0, 580);
    step(705, 135, 150, {
      material: 'breakable',
      strength: 1
    });
    anchor(950, 340);
    life('bot', 1130, 68);
    roof(1400, 1180);
    pinch(1820, 270);
    life('grazer', 1630);
  }
  {
    const {
      roof,
      life,
      ledge,
      hill
    } = room('crown', 'The breach', 4, 0, 3, 2170, 800);
    roof(0, 400);
    hill(540, 970, 230);
    ledge(1120, 335, 387);
    life('moth', 1310, 450);
    life('memory', 1120, 426);
    roof(1690, 480, 138);
  }
  {
    const {
      roof,
      life,
      step,
      ball
    } = room('mill', 'The blind foundry', 3, 1, 1, 2520, 530, .23);
    roof(0, 635);
    ball(405);
    step(830, 320, 174);
    life('bot', 975, 240);
    roof(1380, 1140);
    life('crawler', 1970);
    life('grazer', 2210);
  }
  {
    const {
      roof,
      life,
      ferry,
      ledge,
      anchor
    } = room('eye', 'The long sight', 4, 1, 3, 2380, 810, .24);
    roof(0, 455);
    ferry(540, 106, 265);
    ledge(970, 540, 413);
    anchor(1240, 605);
    life('wisp', 1150, 490);
    life('memory', 1490, 460);
    roof(1790, 590);
  }
  {
    const {
      roof,
      life,
      step,
      ledge
    } = room('loom', 'The thread press', 3, 2, 1, 2230);
    roof(0, 405);
    step(470, 120, 146);
    ledge(695, 230, 205);
    life('bot', 1070, 60);
    roof(1390, 840);
    life('crawler', 1650);
    life('source', 1300);
  }
  {
    const {
      roof,
      life
    } = room('seal', 'The three petals', 4, 2, 3, 1680, 660, .3);
    roof(0, 410);
    roof(1305, 375);
    life('cradle', 603, 12);
    life('moth', 834, 132);
  }
  {
    const {
      roof,
      life,
      ledge,
      anchor,
      pinch
    } = room('well', 'The root well', 0, 3, 2, 2240, 700);
    roof(0, 350);
    pinch(350, 170);
    life('source', 810);
    ledge(990, 320, 245);
    anchor(1180, 500);
    life('memory', 1150, 290);
    roof(1575, 665);
    life('grazer', 1800);
  }
  {
    const {
      roof,
      life,
      step,
      hill
    } = room('seep', 'The filter beds', 1, 3, 2, 2600, 540, .32);
    roof(0, 480);
    hill(500, 530, 120);
    life('crawler', 1120);
    step(1290, 140, 130);
    roof(1560, 1040, 135);
    life('tainted', 2080);
  }
  {
    const {
      roof,
      life
    } = room('shelter', 'Houses in the pipes', 2, 3, 2, 1950, 540);
    roof(0, 450);
    roof(1360, 590);
    life('cradle', 770, 10);
    life('grazer', 1100);
    life('moth', 900, 144);
  }
  {
    const {
      roof,
      life,
      step,
      ball
    } = room('ossuary', 'The curled garden', 3, 3, 2, 2380, 630, .32);
    roof(0, 560);
    step(640, 170, 100);
    ball(955);
    life('tainted', 1260, 23, {
      key: 'root'
    });
    roof(1610, 770, 132);
    life('moth', 1540, 122);
  }
  {
    const {
      roof,
      life,
      ledge,
      anchor,
      step
    } = room('heart', 'The last shutter', 4, 3, 3, 2560, 880, .36);
    roof(0, 410);
    step(485, 220, 145);
    ledge(835, 290, 220);
    anchor(1210, 540);
    life('wisp', 1545, 100, {
      key: 'hush',
      boss: true
    });
    life('source', 730);
    roof(2060, 500);
  }
  function shutter(id, x, by) {
    const r = rooms.find(room => room.id === id);
    r.items.push({
      id: id + '-shutter',
      kind: 'surface',
      x,
      y: r.floor / 2,
      w: 58,
      h: r.floor + 8,
      rot: 0,
      material: 'solid',
      grip: .4,
      shutter: by
    });
  }
  shutter('mill', 1510, 'mill-drive');
  shutter('weave', 1370, 'weave-lock');
  const mill = rooms.find(r => r.id === 'mill');
  mill.life.push({
    id: 'mill-east',
    type: 'bot',
    x: 1695,
    y: 480
  });
  const weave = rooms.find(r => r.id === 'weave');
  weave.life.push({
    type: 'plate',
    x: 1190,
    y: 530,
    id: 'left-pad'
  }, {
    type: 'plate',
    x: 1465,
    y: 530,
    id: 'right-pad'
  });
  const get = id => rooms.find(r => r.id === id);
  function link(a, b, x1, x2, h1 = 0, h2 = 0) {
    const left = get(a),
      right = get(b),
      same = left.row === right.row;
    const make = (r, t, x, h, sign) => ({
      to: t.id,
      x: x ?? (same ? sign === 1 ? r.width - 64 : 64 : r.width / 2),
      y: r.floor - h,
      dir: same ? sign : Math.sign(t.row - r.row) * 2
    });
    left.doors.push(make(left, right, x1, h1, 1));
    right.doors.push(make(right, left, x2, h2, -1));
    links.push([a, b]);
  }
  link('wake', 'weave');
  link('weave', 'court');
  link('court', 'loom');
  link('loom', 'seal');
  link('hollow', 'vent');
  link('vent', 'bell');
  link('bell', 'mill');
  link('mill', 'eye');
  link('loft', 'cistern');
  link('cistern', 'relay');
  link('relay', 'kiln');
  link('kiln', 'crown');
  link('well', 'seep');
  link('seep', 'shelter');
  link('shelter', 'ossuary');
  link('wake', 'well', 415, 767);
  link('weave', 'vent', 1800, 1290);
  link('hollow', 'loft', 1410, 1250);
  link('court', 'bell', 1010, 1140, 395);
  link('court', 'shelter', 1270, 610);
  link('bell', 'relay', 945, 1070, 325);
  link('mill', 'kiln', 1290, 1260);
  link('eye', 'crown', 1270, 1660, 413);
  link('eye', 'seal', 1710, 473);
  link('loom', 'ossuary', 1240, 1495);
  link('seal', 'heart', 973, 1155);
  get('heart').doors.push({
    x: 2480,
    y: 880,
    to: 'beyond',
    dir: 1
  });
  return {
    rooms,
    get,
    links
  };
})();
