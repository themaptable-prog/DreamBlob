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
  workshop.name = 'The open dream';
  workshop.width = 7200;
  workshop.height = 3200;
  workshop.items = workshop.items.filter(item => item.id !== 'wall-right');
  const left = workshop.items.find(item => item.id === 'wall-left');
  left.y = 1600;
  left.h = 3200;
  workshop.items.push(surface('outer-floor', 3600, 3060, 7200, 120), surface('outer-wall', 7220, 1600, 40, 3200), surface('gap-walk-a', 2680, 1120, 320, 100), surface('gap-walk-b', 3040, 1120, 320, 100), surface('curve-rise', 3500, 1040, 440, 220, {
    points: [{
      x: -220,
      y: -30
    }, {
      x: 220,
      y: -30
    }, {
      x: 220,
      y: 190
    }, {
      x: -220,
      y: 190
    }],
    edges: [{
      cx: 0,
      cy: -260
    }, null, null, null]
  }), surface('curve-bowl', 3970, 1590, 440, 240, {
    points: [{
      x: -220,
      y: -100
    }, {
      x: 220,
      y: -100
    }, {
      x: 220,
      y: 140
    }, {
      x: -220,
      y: 140
    }],
    edges: [{
      cx: 0,
      cy: 180
    }, null, null, null]
  }), surface('sphere-large', 4170, 1000, 320, 320, {
    shape: 'ellipse'
  }), surface('oval-tilt', 3600, 2130, 520, 180, {
    shape: 'ellipse',
    rot: -.25
  }), surface('sphere-small', 4500, 1310, 180, 180, {
    shape: 'ellipse'
  }), surface('translation-diagonal', 4730, 1420, 300, 35, {
    motion: {
      dx: 340,
      dy: -350,
      period: 6,
      phase: 0
    }
  }), surface('rotating-beam', 5390, 1000, 650, 40, {
    animation: {
      period: 8,
      rotationSpeed: .4
    }
  }), surface('rotating-oval', 4470, 2190, 400, 150, {
    shape: 'ellipse',
    animation: {
      period: 10,
      rotate: Math.PI
    }
  }), surface('resize-platform', 6040, 1500, 290, 75, {
    animation: {
      period: 7,
      resizeX: 1.1,
      resizeY: 1.8
    }
  }), surface('shearing-block', 6590, 1000, 280, 240, {
    animation: {
      period: 6,
      shearX: .8,
      shearY: .2,
      rotate: .15
    }
  }), surface('morphing-curve', 5020, 2210, 440, 210, {
    points: [{
      x: -220,
      y: -30
    }, {
      x: 220,
      y: -30
    }, {
      x: 220,
      y: 180
    }, {
      x: -220,
      y: 180
    }],
    edges: [{
      cx: 0,
      cy: -140
    }, null, null, null],
    animation: {
      period: 7,
      curve: 180
    }
  }), surface('moving-round', 5800, 2150, 240, 240, {
    shape: 'ellipse',
    animation: {
      period: 6,
      translateX: 260,
      translateY: -160,
      resizeX: .45
    }
  }), surface('gap-wall-a', 6100, 2440, 45, 180), surface('gap-wall-b', 6100, 2220, 45, 180), surface('long-roof-a', 5620, 1850, 320, 35), surface('long-roof-b', 5980, 1850, 320, 35), surface('high-perch', 6560, 580, 640, 35), surface('far-landing', 6700, 2790, 500, 45), {
    id: 'anchor-roaming',
    kind: 'anchor',
    x: 4870,
    y: 560,
    w: 24,
    h: 24,
    rot: 0,
    animation: {
      period: 7,
      translateX: 360,
      translateY: 140
    }
  }, {
    id: 'anchor-far',
    kind: 'anchor',
    x: 6390,
    y: 1550,
    w: 24,
    h: 24,
    rot: 0
  }, {
    id: 'far-checkpoint',
    kind: 'checkpoint',
    x: 6070,
    y: 2900,
    w: 26,
    h: 60,
    rot: 0
  }, {
    id: 'far-goal',
    kind: 'goal',
    x: 6820,
    y: 2720,
    w: 36,
    h: 80,
    rot: 0
  });
  for (let i = 0; i < 9; i++) workshop.items.push({
    id: 'explore-orb-' + i,
    kind: 'orb',
    x: 2900 + i * 430,
    y: 2900,
    w: 34 + i % 3 * 8,
    h: 34 + i % 3 * 8,
    rot: 0
  });
  workshop.labels = [{
    x: 120,
    y: 970,
    text: 'FIRST STEPS'
  }, {
    x: 2520,
    y: 950,
    text: 'SMALL GAPS · KEEP WALKING'
  }, {
    x: 3290,
    y: 610,
    text: 'CURVE GARDEN'
  }, {
    x: 4550,
    y: 1790,
    text: 'MOVING MATTER'
  }, {
    x: 5850,
    y: 540,
    text: 'ROTATE / RESIZE / TRANSFORM'
  }, {
    x: 5440,
    y: 2010,
    text: 'CEILING + WALL CONNECTIONS'
  }, {
    x: 3180,
    y: 2820,
    text: 'THE LONG FLOOR'
  }, {
    x: 6460,
    y: 2600,
    text: 'THE FAR DREAM'
  }];
  const marker = (id, kind, x, floorY) => ({
    id,
    kind,
    x,
    y: floorY - 44,
    w: 38,
    h: 80,
    rot: 0
  });
  const orb = (id, x, floorY) => ({
    id,
    kind: 'orb',
    x,
    y: floorY - 24,
    w: 32,
    h: 32,
    rot: 0
  });
  function terrain(id, width, height, top, curves = {}) {
    const vertices = [...top, [width, height - 30], [0, height - 30]];
    return surface(id, width / 2, height / 2, width, height, {
      points: vertices.map(([x, y]) => ({
        x: x - width / 2,
        y: y - height / 2
      })),
      edges: vertices.map((_, i) => curves[i] ? {
        cx: curves[i][0] - width / 2,
        cy: curves[i][1] - height / 2
      } : null)
    });
  }
  function stage(number, title, direction, width, height, spawn, hint, items, labels = []) {
    return {
      id: 'course-' + number,
      name: String(number).padStart(2, '0') + ' · ' + title,
      direction,
      difficulty: number === 10 ? 'Medium' : number <= 3 ? 'Beginner' : 'Easy',
      width,
      height,
      spawn,
      hint,
      background: '#0a0c14',
      items,
      labels: labels.map(([x, y, text]) => ({
        x,
        y,
        text,
        color: '#85b8f68c'
      }))
    };
  }
  const campaign = [stage(1, 'A little wander', 'Sideways →', 1450, 850, {
    x: 130,
    y: 620
  }, 'Steer right: drag on empty space or use →. Reach the glowing gate.', [terrain('meadow', 1450, 850, [[0, 680], [480, 680], [620, 650], [820, 650], [970, 680], [1450, 680]]), orb('hello-orb', 720, 650), marker('finish', 'goal', 1310, 680)], [[130, 545, 'A LITTLE WANDER →'], [1030, 565, 'THE GLOWING GATE IS THE FINISH']]), stage(2, 'Little leaps', 'Sideways →', 1700, 900, {
    x: 130,
    y: 635
  }, 'Keep steering across tiny gaps. Flick upward or press Space to jump the wider one.', [surface('catch-floor', 850, 850, 1700, 60), surface('start', 220, 730, 440, 60), surface('step-a', 585, 710, 220, 60), surface('step-b', 850, 690, 240, 60), surface('last', 1370, 710, 620, 60), marker('checkpoint', 'checkpoint', 850, 660), marker('finish', 'goal', 1550, 680)], [[130, 565, 'SMALL GAPS, SMALL HOPS'], [1010, 555, 'HOP →'], [1090, 755, 'MISSED? THE FLOOR CATCHES YOU']]), stage(3, 'The first climb', 'Up ↑', 1450, 1500, {
    x: 130,
    y: 1250
  }, 'Keep steering right to climb each wall and round its corner. Jump whenever you like.', [terrain('stair-garden', 1450, 1500, [[0, 1310], [360, 1310], [360, 1150], [590, 1150], [590, 990], [820, 990], [820, 830], [1050, 830], [1050, 670], [1450, 670]]), marker('checkpoint', 'checkpoint', 710, 990), marker('finish', 'goal', 1290, 670)], [[100, 1160, 'UP WE GO ↑'], [640, 870, 'KEEP STEERING AROUND THE CORNERS']]), stage(4, 'Soft landing', 'Down ↓', 1600, 1650, {
    x: 140,
    y: 295
  }, 'Follow the terraces down. Tap the blob to detach; swipe down in the air to slam.', [terrain('downstairs', 1600, 1650, [[0, 350], [350, 350], [350, 590], [640, 590], [640, 830], [930, 830], [930, 1070], [1200, 1070], [1200, 1370], [1600, 1370]]), marker('checkpoint', 'checkpoint', 1040, 1070), orb('splash-orb-a', 1330, 1370), orb('splash-orb-b', 1410, 1370), marker('finish', 'goal', 1500, 1370)], [[110, 210, 'FOLLOW THE TERRACES ↓'], [710, 710, 'TAP TO LET GO · SWIPE DOWN TO SLAM']]), stage(5, 'Ripple garden', 'Sideways →', 1900, 1100, {
    x: 130,
    y: 725
  }, 'Stay sticky and follow the rolling hills. Try Spin on a broad curve if you like.', [terrain('ripple', 1900, 1100, [[0, 790], [350, 790], [850, 790], [1350, 790], [1750, 790], [1900, 790]], {
    1: [600, 390],
    2: [1100, 1040],
    3: [1550, 430]
  }), marker('checkpoint', 'checkpoint', 1100, 915), marker('finish', 'goal', 1820, 790), surface('round-decoration', 1050, 400, 140, 140, {
    shape: 'ellipse'
  })], [[110, 630, 'RIPPLE GARDEN →'], [980, 540, 'ROUND THE HILLS, THROUGH THE DIP']]), stage(6, 'Cloud steps', 'Up ↑', 1700, 1700, {
    x: 130,
    y: 1440
  }, 'Climb the broad steps. The moving cloud is an optional shortcut, with a safe floor below.', [terrain('cloud-stairs', 1700, 1700, [[0, 1500], [360, 1500], [360, 1300], [620, 1300], [620, 1100], [880, 1100], [880, 900], [1140, 900], [1140, 700], [1400, 700], [1400, 500], [1700, 500]]), surface('cloud-lift', 760, 1020, 180, 28, {
    motion: {
      dx: 0,
      dy: -260,
      period: 6,
      phase: 0
    }
  }), marker('checkpoint', 'checkpoint', 1000, 900), marker('finish', 'goal', 1550, 500)], [[110, 1340, 'CLOUD STEPS ↑'], [920, 760, 'TAKE YOUR TIME']]), stage(7, 'The way back', 'Sideways ← / down', 1700, 1200, {
    x: 1560,
    y: 385
  }, 'This time head left. Round the gentle hill, then follow the path downhill.', [terrain('leftbound', 1700, 1200, [[0, 960], [300, 960], [650, 800], [1000, 650], [1350, 440], [1700, 440]], {
    2: [825, 460],
    3: [1175, 680]
  }), marker('checkpoint', 'checkpoint', 680, 757), marker('finish', 'goal', 150, 960), orb('trail-orb', 430, 901)], [[1300, 295, '← THE WAY BACK'], [280, 760, '← KEEP GOING']]), stage(8, 'Round and rising', 'Up ↑', 1750, 1600, {
    x: 130,
    y: 1350
  }, 'A steeper climb with a slow lift and a rounded ledge. The staircase is always available.', [terrain('round-stairs', 1750, 1600, [[0, 1410], [360, 1410], [360, 1170], [650, 1170], [650, 930], [940, 930], [940, 690], [1150, 690], [1230, 690], [1230, 450], [1750, 450]], {
    6: [1045, 590]
  }), surface('slow-lift', 490, 1100, 140, 24, {
    motion: {
      dx: 0,
      dy: -190,
      period: 7,
      phase: 0
    }
  }), marker('checkpoint', 'checkpoint', 800, 930), marker('finish', 'goal', 1580, 450)], [[100, 1250, 'ROUND AND RISING ↑'], [1260, 320, 'THE LAST LEDGE']]), stage(9, 'Raindrop lane', 'Down ↓', 1500, 1900, {
    x: 160,
    y: 245
  }, 'Drop from terrace to terrace. Slam into the loose orbs for a splash, or take the slow route.', [terrain('rain-terraces', 1500, 1900, [[0, 300], [340, 300], [340, 650], [620, 650], [620, 1000], [680, 1000], [840, 1000], [900, 1000], [900, 1350], [1180, 1350], [1180, 1710], [1500, 1710]], {
    5: [760, 860]
  }), orb('rain-orb-a', 1040, 1350), orb('rain-orb-b', 1290, 1710), orb('rain-orb-c', 1370, 1710), marker('checkpoint', 'checkpoint', 1010, 1350), marker('finish', 'goal', 1410, 1710)], [[90, 155, 'RAINDROP LANE ↓'], [670, 820, 'DOWN, DOWN, DOWN'], [1000, 1230, 'SPLASH ZONE']]), stage(10, 'A small adventure', 'Across → / up ↑ / down ↓', 2600, 1600, {
    x: 130,
    y: 1260
  }, 'Combine what you know: climb, cross the gaps, round the hill, then descend to the final gate.', [surface('safety-floor', 1300, 1510, 2600, 80), terrain('adventure-rise', 1250, 1450, [[0, 1320], [340, 1320], [340, 1130], [600, 1130], [600, 940], [850, 940], [850, 750], [1250, 750]]), surface('crossing', 1430, 770, 220, 40), surface('ferry', 1645, 770, 110, 30, {
    motion: {
      dx: 0,
      dy: -65,
      period: 5,
      phase: 0
    }
  }), surface('hill', 1870, 820, 280, 240, {
    shape: 'ellipse'
  }), terrain('adventure-finish', 2600, 1600, [[0, 1530], [1710, 1530], [1710, 1120], [2070, 1120], [2070, 1320], [2600, 1320]]), marker('checkpoint', 'checkpoint', 1110, 750), marker('finish', 'goal', 2450, 1320)], [[100, 1150, 'ONE SMALL ADVENTURE →'], [1020, 610, 'CHECKPOINT · HOP THE GAPS'], [2090, 1170, 'THE LAST LITTLE DESCENT']])];
  return {
    builtins: [...campaign, workshop],
    campaign,
    sandbox: workshop,
    blank
  };
})();
