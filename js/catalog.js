'use strict';

(() => {
  const owner = id => {
    const prefix = id.split('.')[0];
    return ['jump', 'launch', 'spin', 'booster', 'hover', 'tether'].includes(prefix) ? prefix : prefix === 'throw' ? 'grab' : null;
  };
  const n = (id, group, label, initial, min, max, step, extra = {}) => DB.setting({
    id,
    group,
    label,
    default: initial,
    min,
    max,
    step,
    type: 'number',
    owner: owner(id),
    ...extra
  });
  const b = (id, group, label, initial) => DB.setting({
    id,
    group,
    label,
    default: initial,
    type: 'boolean'
  });
  n('physics.gravity', 'Physics', 'Gravity', 1400, 0, 3500, 25);
  n('physics.terminal', 'Physics', 'Terminal speed', 1500, 200, 3000, 25);
  n('physics.radius', 'Physics', 'Blob radius', 19, 9, 40, 1, {
    changed: v => {
      if (DB.world?.player) DB.world.player.r = v;
    }
  });
  n('move.speed', 'Movement', 'Walk speed', 280, 40, 700, 10);
  n('move.accel', 'Movement', 'Acceleration', 1800, 100, 5000, 50);
  n('move.air', 'Movement', 'Air steering', 0.35, 0, 1, 0.05);
  n('move.crawl', 'Movement', 'Crawl speed', 245, 20, 450, 5);
  b('move.sticky', 'Movement', 'Follow surface edges', true);
  n('move.gap', 'Movement', 'Maximum surface gap', 64, 0, 150, 2);
  b('move.wall', 'Movement', 'Wall crawl', true);
  b('move.ceiling', 'Movement', 'Ceiling crawl', true);
  n('jump.speed', 'Jump', 'Jump impulse', 540, 150, 1000, 10);
  n('jump.budget', 'Jump', 'Jump budget', 2, 1, 5, 1);
  n('jump.coyote', 'Jump', 'Floor grace (seconds)', 0.12, 0, 0.4, 0.01);
  n('launch.speed', 'Launch', 'Maximum launch', 1100, 200, 2000, 25);
  n('launch.distance', 'Launch', 'Full power drag', 180, 40, 350, 5);
  n('spin.speed', 'Spin', 'Burst speed', 640, 100, 1400, 20);
  n('spin.duration', 'Spin', 'Duration (seconds)', 1.2, 0.2, 4, 0.1);
  n('spin.strength', 'Spin', 'Strength', 1, 1, 3, 1);
  n('booster.duration', 'Booster', 'Burn time', 1.2, .2, 3, .1);
  n('booster.thrust', 'Booster', 'Acceleration', 1150, 300, 2400, 25);
  b('view.guides', 'View', 'Desktop control guide (V)', false);
  b('view.brush', 'View', 'Repaint during camera travel', true);
  DB.setting({
    id:'view.finish', group:'View', label:'Paint finish', type:'select', default:'bristle',
    options:[
      {value:'bristle',label:'Dry brush'},
      {value:'hatch',label:'Crosshatch'},
      {value:'chalk',label:'Soft chalk'}
    ]
  });
  b('view.labels', 'View', 'Show text & gameplay diagnostics', false);
  b('session.playground', 'Session', 'Start in developer playground', false);
  n('hover.duration', 'Hover', 'Duration (seconds)', 1.5, 0.2, 6, 0.1);
  n('tether.range', 'Tether', 'Cast range', 900, 100, 1800, 25);
  n('tether.pull', 'Tether', 'Grapple speed', 500, 100, 1200, 25);
  n('throw.speed', 'Grab & throw', 'Throw speed', 780, 100, 1600, 20);
  DB.setting({
    id: 'input.aimMode',
    group: 'Gestures',
    label: 'Blob aiming',
    type: 'select',
    default: 'outward',
    options: [{
      value: 'pull',
      label: 'Pull back'
    }, {
      value: 'outward',
      label: 'Drag outward'
    }]
  });
  n('input.drag', 'Gestures', 'Drag threshold (px)', 12, 4, 40, 1);
  n('input.flick', 'Gestures', 'Flick distance (px)', 45, 20, 120, 1);
  n('input.flickTime', 'Gestures', 'Flick window (ms)', 180, 70, 350, 5);
  n('input.hold', 'Gestures', 'Hold time (ms)', 440, 200, 1000, 10);
  n('input.ref', 'Gestures', 'Steering distance (px)', 105, 35, 240, 5);
  n('view.zoom', 'View', 'Game zoom', 1, 0.4, 2.2, 0.05);
  b('view.follow', 'View', 'Follow blob', true);
  b('view.grid', 'View', 'Grid', false);
  b('debug.contacts', 'Diagnostics', 'Contact normals', false);
  b('debug.bounds', 'Diagnostics', 'Collision outlines', false);
  b('debug.velocity', 'Diagnostics', 'Velocity vector', false);
  b('debug.trace', 'Diagnostics', 'Detailed mechanic trace', false);
  n('editor.grid', 'Editor', 'Grid snap', 10, 0, 50, 1);
})();
