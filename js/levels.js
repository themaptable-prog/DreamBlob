'use strict';

DB.levels = (() => {
  const surface = (id, x, y, w, h, extra = {}) => ({
    id,
    kind: 'surface',
    x,
    y,
    w,
    h,
    rot: 0,
    material: 'solid',
    grip: 0.45,
    ...extra
  });
  const workshop = {
    id: 'workshop',
    name: 'The first dream',
    width: 2500,
    height: 1250,
    spawn: {
      x: 170,
      y: 1000
    },
    background: '#0a0c14',
    items: [surface('ground-left', 430, 1120, 860, 100), surface('ground-right', 1890, 1120, 1220, 100), surface('wall-left', -20, 600, 40, 1250), surface('wall-right', 2520, 600, 40, 1250), surface('step-one', 490, 990, 190, 30), surface('step-two', 700, 850, 140, 30), surface('crawl-wall', 930, 905, 45, 330), surface('crawl-roof', 1060, 740, 300, 35), surface('ice', 1700, 1055, 260, 30, {
      material: 'ice',
      grip: 0.02
    }), surface('bounce', 2060, 1050, 180, 36, {
      material: 'bounce'
    }), surface('break-one', 1390, 965, 70, 210, {
      material: 'breakable',
      strength: 1
    }), surface('break-two', 1470, 965, 70, 210, {
      material: 'breakable',
      strength: 2
    }), surface('permeable', 1220, 930, 90, 180, {
      material: 'permeable',
      strength: 1
    }), surface('lift', 1090, 1080, 140, 25, {
      motion: {
        dx: 0,
        dy: -320,
        period: 4,
        phase: 0
      }
    }), surface('ramp', 340, 710, 240, 90, {
      points: [{
        x: -120,
        y: 45
      }, {
        x: 120,
        y: -45
      }, {
        x: 120,
        y: 45
      }]
    }), surface('bridge', 610, 620, 260, 28, {
      rot: -0.15
    }), surface('ceiling', 1530, 485, 650, 35), surface('high-island', 2100, 690, 300, 40), {
      id: 'anchor-one',
      kind: 'anchor',
      x: 1190,
      y: 370,
      w: 24,
      h: 24,
      rot: 0
    }, {
      id: 'anchor-two',
      kind: 'anchor',
      x: 1800,
      y: 330,
      w: 24,
      h: 24,
      rot: 0
    }, {
      id: 'orb-one',
      kind: 'orb',
      x: 280,
      y: 1030,
      w: 34,
      h: 34,
      rot: 0
    }, {
      id: 'orb-two',
      kind: 'orb',
      x: 380,
      y: 1030,
      w: 42,
      h: 42,
      rot: 0
    }, {
      id: 'checkpoint',
      kind: 'checkpoint',
      x: 1610,
      y: 1020,
      w: 26,
      h: 60,
      rot: 0
    }, {
      id: 'goal',
      kind: 'goal',
      x: 2200,
      y: 625,
      w: 36,
      h: 80,
      rot: 0
    }, surface('hazard', 1090, 1230, 340, 30, {
      material: 'hazard'
    })]
  };
  const blank = () => ({
    id: 'new-level',
    name: 'Untitled dream',
    width: 2000,
    height: 1200,
    spawn: {
      x: 150,
      y: 980
    },
    background: '#0a0c14',
    items: [surface('floor', 1000, 1100, 2000, 60)]
  });
  return {
    builtins: [workshop],
    blank
  };
})();
