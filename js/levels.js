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
  const campaign = DB.grounds.campaign();
  return {
    builtins: [...DB.wreck.rooms, workshop, ...campaign],
    campaign,
    sandbox: workshop,
    blank
  };
})();
