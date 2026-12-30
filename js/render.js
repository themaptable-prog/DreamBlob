'use strict';

DB.render = (() => {
  const canvas = document.getElementById('game'),
    screen = canvas.getContext('2d'),
    G = DB.geometry,
    T = DB.theme;
  const camera = {
    x: 170,
    y: 950,
    scale: 1
  };
  let ctx=screen;
  let width = innerWidth,
    height = innerHeight,
    fx = [],
    waves = [],
    last = performance.now();
  function resize() {
    width = innerWidth;
    height = innerHeight;
    const phone = matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(devicePixelRatio || 1, phone ? 1.6 : 2,
      Math.sqrt((phone ? 1400000 : 5600000) / Math.max(1, width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx=screen;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  canvas.addEventListener('contextlost', () => {
    DB.input.cancel();
    DB.app.setPause('context', true);
    DB.diagnostics.record('canvas:lost');
  });
  canvas.addEventListener('contextrestored', () => {
    resize();
    DB.app.setPause('context', false);
  });
  addEventListener('resize', resize);
  resize();
  function updateCamera(dt = 0) {
    if (DB.editor.active) {
      Object.assign(camera, DB.editor.camera);
      return;
    }
    camera.scale = DB.value('view.zoom') * Math.min(1, Math.max(0.6, width / 1000));
    if (DB.expedition.active()) camera.scale = DB.value('view.zoom') * Math.min(1.85, Math.max(.83, Math.min(width / 860, height / 500)));
    if (DB.value('view.follow')) {
      const p = DB.world.player,
        k = dt ? 1 - Math.exp(-7 * dt) : 1;
      camera.x += (p.x - camera.x) * k;
      camera.y += (p.y - camera.y) * k;
      if (DB.expedition.active()) {
        const w = width / camera.scale / 2,
          h = height / camera.scale / 2,
          r = DB.world.definition;
        camera.x = DB.clamp(camera.x, Math.min(w - 24, r.width / 2), Math.max(r.width - w + 24, r.width / 2));
        camera.y = DB.clamp(camera.y, Math.min(h, r.height / 2), Math.max(r.height - h, r.height / 2));
      }
    }
  }
  const toScreen = p => ({
    x: (p.x - camera.x) * camera.scale + width / 2,
    y: (p.y - camera.y) * camera.scale + height / 2
  });
  const toWorld = p => ({
    x: (p.x - width / 2) / camera.scale + camera.x,
    y: (p.y - height / 2) / camera.scale + camera.y
  });
  function path(points) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
  }
  function circle(x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function line(a, b, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function label(text, x, y, color = T.muted, size = 11) {
    if (!DB.editor.active && !DB.value('view.labels')) return;
    ctx.fillStyle = color;
    ctx.font = size + 'px ui-monospace,monospace';
    ctx.fillText(text, x, y);
  }
  function surface(item) {
    const colors = {
      solid: ['#182333', '#60748c'],
      ice: ['#162d40', T.blue],
      bounce: ['#2d2936', T.pink],
      breakable: ['#352d20', T.gold],
      permeable: ['#25223b', '#b3a1ed'],
      hazard: ['#371e30', T.pink],
      oneway: ['#1b302d', T.mint]
    };
    const [fill, stroke] = colors[item.material] || colors.solid,
      pts = G.points(item);
    path(pts);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.2 / camera.scale;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    ctx.save();
    path(pts);
    ctx.clip();
    if (['breakable', 'permeable', 'ice'].includes(item.material)) {
      const b = G.bounds(item);
      ctx.globalAlpha = 0.2;
      const step = item.material === 'permeable' ? 13 : 25;
      for (let x = b.minX - b.maxY + b.minY; x < b.maxX + 40; x += step) line({
        x,
        y: b.maxY
      }, {
        x: x + b.maxY - b.minY,
        y: b.minY
      }, stroke, 1 / camera.scale);
    }
    if (item.material === 'bounce') {
      for (let x = -item.w / 2 + 10; x < item.w / 2; x += 22) {
        const p = G.rotate({
          x,
          y: -item.h / 2 + 7
        }, item.rot);
        label('⌃', item.x + p.x, item.y + p.y + 5, T.pink, 16);
      }
    }
    if (item.material === 'hazard') {
      for (let x = -item.w / 2; x < item.w / 2; x += 20) {
        path([{
          x: item.x + x,
          y: item.y + item.h / 2
        }, {
          x: item.x + x + 10,
          y: item.y - item.h / 2
        }, {
          x: item.x + x + 20,
          y: item.y + item.h / 2
        }]);
        ctx.fillStyle = '#f28fae77';
        ctx.fill();
      }
    }
    ctx.restore();
    if (item.material === 'breakable' || item.material === 'permeable') label(String(item.strength || 1), item.x - 3, item.y + 4, stroke, 10);
    if (item.motion) {
      circle(item.x, item.y, 3, T.blue);
    }
  }
  function item(i) {
    if (i.kind === 'surface') {
      surface(i);
      return;
    }
    if (i.kind === 'orb') {
      circle(i.x, i.y, i.w / 2, '#1b3440', '#85b8f6');
      circle(i.x - i.w * 0.12, i.y - i.w * 0.15, i.w * 0.2, '#85b8f622');
      line({
        x: i.x - i.w * .18,
        y: i.y
      }, {
        x: i.x + i.w * .18,
        y: i.y
      }, T.blue, 1);
      return;
    }
    if (i.kind === 'anchor') {
      circle(i.x, i.y, 13, '#172c31', T.mint);
      circle(i.x, i.y, 5, T.mint);
      ctx.save();
      ctx.translate(i.x, i.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = T.mint;
      ctx.strokeRect(-18, -18, 36, 36);
      ctx.restore();
      return;
    }
    if (i.kind === 'checkpoint') {
      line({
        x: i.x,
        y: i.y + i.h / 2
      }, {
        x: i.x,
        y: i.y - i.h / 2
      }, T.blue, 2);
      path([{
        x: i.x,
        y: i.y - i.h / 2
      }, {
        x: i.x + 25,
        y: i.y - i.h / 2 + 10
      }, {
        x: i.x,
        y: i.y - i.h / 2 + 20
      }]);
      ctx.fillStyle = T.blue;
      ctx.fill();
      return;
    }
    if (i.kind === 'goal') {
      circle(i.x, i.y, 30, null, T.mint);
      circle(i.x, i.y, 21, '#86f1cc0b', '#86f1cc66');
      ctx.save();
      ctx.translate(i.x, i.y);
      ctx.rotate(DB.world.time * 0.6);
      ctx.strokeStyle = T.mint;
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.restore();
    }
  }
  function blob() {
    const p = DB.world.player,
      t = performance.now() / 1000;
    if (p.mode?.id === 'tether') {
      const m = p.mode;
      ctx.save();
      if (m.tetherMode === 'rope') ctx.setLineDash([7, 4]);
      line(p, m, m.tetherMode === 'rope' ? T.gold : T.blue, 2 / camera.scale);
      ctx.restore();
      circle(m.x, m.y, 5, T.blue);
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    const spin = p.mode?.id === 'spin';
    const slamming = p.mode?.id === 'slam';
    const splashProgress = p.splash ? (DB.world.time - p.splash.started) / p.splash.duration : 1;
    const splash = splashProgress >= 0 && splashProgress < 1 ? Math.pow(1 - splashProgress, 2) : 0;
    const {flash:injury, invulnerable} = DB.expedition.state;
    if (p.wounds && invulnerable > 0) {
      ctx.save();
      ctx.globalAlpha = .4 + Math.sin(invulnerable*20)*.28;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ff9883';
      ctx.beginPath();
      ctx.arc(0,0,p.r + 5,-Math.PI/2,Math.PI*(2*invulnerable/1.45-.5));
      ctx.stroke();
      ctx.restore();
    }
    if (injury > 0) {
      const hit = Math.min(1, injury / .4);
      ctx.rotate(hit * .32 * Math.sin(hit * 15));
      ctx.scale(1 - hit * .24, 1 + hit * .23);
    }
    const red = injury > .12 || slamming || splash > 0.05;
    ctx.shadowColor = red ? '#ff6276' : spin ? '#b3a1ed' : T.mint;
    ctx.shadowBlur = 0;
    const gradient = ctx.createRadialGradient(-p.r * .3, -p.r * .4, 2, 0, 0, p.r);
    gradient.addColorStop(0, red ? '#ffb8ac' : '#bcffe7');
    gradient.addColorStop(1, red ? '#e94361' : spin ? '#b3a1ed' : '#5db99f');
    let sx = 1 + Math.min(Math.abs(p.vx) / 3000, .12);
    let sy = 1 - Math.min(Math.abs(p.vx) / 5000, .08);
    if (slamming) {
      sx = 0.7;
      sy = 1.55;
      ctx.translate(0, p.r * (1 - sy));
    }
    if (splash) {
      sx = 1 + splash * 0.9;
      sy = 1 - splash * 0.52;
      ctx.translate(0, p.r * (1 - sy));
    }
    if (p.reach) {
      const progress = (DB.world.time - p.reach.started) / p.reach.duration;
      if (progress >= 0 && progress < 1) {
        const reach = Math.sin(progress * Math.PI);
        const normal = p.reach.normal,
          angle = Math.atan2(-normal.y, -normal.x);
        ctx.translate(-normal.x * p.r * 0.15 * reach, -normal.y * p.r * 0.15 * reach);
        ctx.rotate(angle);
        ctx.scale(1 + reach * 0.35, 1 - reach * 0.18);
        ctx.rotate(-angle);
      }
    }
    if (DB.expedition.squeezed) {
      sx = 1.73;
      sy = 9 / p.r;
    }
    ctx.scale(sx, sy);
    circle(0, 0, p.r, gradient);
    DB.painting.skin(ctx, p);
    ctx.shadowBlur = 0;
    if (spin) {
      ctx.rotate(t * 15);
      ctx.strokeStyle = '#e6dfff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * .7, 0, Math.PI * 1.5);
      ctx.stroke();
    } else {
      const eye = x => {
        const radius = p.r * 0.12;
        const halfStraight = p.r * 0.15;
        const y = -p.r * 0.2;
        ctx.beginPath();
        ctx.arc(x, y - halfStraight, radius, Math.PI, 0);
        ctx.lineTo(x + radius, y + halfStraight);
        ctx.arc(x, y + halfStraight, radius, 0, Math.PI);
        ctx.closePath();
        ctx.fillStyle = red ? '#54222e' : '#193f37';
        ctx.fill();
      };
      eye(-p.r * 0.27 + p.facing * p.r * 0.1);
      eye(p.r * 0.27 + p.facing * p.r * 0.1);
    }
    ctx.restore();
    if (p.mode && ['booster', 'hover'].includes(p.mode.id)) {
      circle(p.x, p.y, p.r + 8 + Math.sin(t * 4) * 2, null, '#85b8f677');
    }
    if (DB.value('debug.contacts')) for (const c of p.contacts) line(c.point, {
      x: c.point.x + c.normal.x * 45,
      y: c.point.y + c.normal.y * 45
    }, T.pink, 2 / camera.scale);
    if (DB.value('debug.velocity')) line(p, {
      x: p.x + p.vx * .12,
      y: p.y + p.vy * .12
    }, T.gold, 1.5 / camera.scale);
  }
  function overlays() {
    const p = DB.world.player,
      gesture = DB.input.gesture;
    if (!DB.editor.active) {
      const carried = DB.carry.held(p);
      const target = carried || !p.mode && DB.carry.nearest(p);
      if (target) {
        const center = toScreen(p),
          object = toScreen(target);
        ctx.save();
        ctx.setLineDash(carried ? [] : [3, 4]);
        if (carried) line(center, object, T.blue + '88', 1.5);
        circle(object.x, object.y, target.w / 2 * camera.scale + 6, null, carried ? T.mint : T.blue);
        ctx.restore();
        label(carried ? 'GRABBED' : 'TAP BLOB TO GRAB', object.x + 12, object.y - target.w / 2 * camera.scale - 10, carried ? T.mint : T.blue, 9);
      }
      if (gesture && !gesture.inside && !DB.expedition.squeezed && ['blob', 'tether'].includes(gesture.zone) && Math.hypot(gesture.x - gesture.sx, gesture.y - gesture.sy) > DB.value('input.drag')) {
        const center = toScreen(p);
        line(center, {
          x: gesture.x,
          y: gesture.y
        }, '#ffffff44');
        if (gesture.zone === 'blob') {
          const aim = DB.motion.aim(gesture);
          const action = p.held ? 'throw' : DB.input.skill;
          const prediction = DB.world.predictShot({
            action,
            ...aim
          });
          const color = action === 'spin' ? '#b3a1ed' : action === 'throw' ? T.blue : T.mint;
          if (prediction) {
            ctx.save();
            ctx.beginPath();
            prediction.points.forEach((point, index) => {
              const screen = toScreen(point);
              if (index === 0) ctx.moveTo(screen.x, screen.y);else ctx.lineTo(screen.x, screen.y);
            });
            ctx.setLineDash([3, 6]);
            ctx.lineWidth = 2;
            ctx.strokeStyle = color;
            ctx.stroke();
            const end = toScreen(prediction.points.at(-1));
            circle(end.x, end.y, prediction.radius * camera.scale, color + '12', color + '88');
            ctx.restore();
            if (prediction.impact) circle(end.x, end.y, 3, T.gold);
          }
          const power = prediction && action === 'launch' ? ' ' + Math.round(prediction.power * 100) + '%' : '';
          label(action.toUpperCase() + power, center.x + 15, center.y + 40, color, 10);
        } else {
          const dir = G.unit(gesture.x - center.x, gesture.y - center.y),
            hit = G.ray(p, dir, DB.world.items, DB.value('tether.range'), i => !i.broken && (i.kind === 'anchor' || i.kind === 'surface' && i.material !== 'hazard'));
          const end = hit ? toScreen(hit) : {
            x: center.x + dir.x * 250,
            y: center.y + dir.y * 250
          };
          ctx.save();
          ctx.setLineDash(DB.input.tetherMode === 'rope' ? [5, 4] : []);
          line(center, end, T.blue);
          ctx.restore();
          circle(end.x, end.y, 5, null, T.blue);
          label(DB.input.tetherMode.toUpperCase(), center.x + 20, center.y + 40, T.blue, 10);
        }
      }
    }
  }
  function editOverlay() {
    const selected = DB.editor.selection();
    ctx.save();
    ctx.setLineDash([6 / camera.scale, 4 / camera.scale]);
    ctx.strokeStyle = T.blue;
    ctx.lineWidth = 1 / camera.scale;
    const d = DB.world.definition;
    ctx.strokeRect(0, 0, d.width, d.height);
    ctx.restore();
    const spawn = d.spawn;
    circle(spawn.x, spawn.y, 10, null, T.mint);
    line({
      x: spawn.x - 15,
      y: spawn.y
    }, {
      x: spawn.x + 15,
      y: spawn.y
    }, T.mint);
    line({
      x: spawn.x,
      y: spawn.y - 15
    }, {
      x: spawn.x,
      y: spawn.y + 15
    }, T.mint);
    label('SPAWN', spawn.x + 17, spawn.y - 12, T.mint, 10 / camera.scale);
    if (!selected) return;
    ctx.save();
    path(G.points(selected));
    ctx.strokeStyle = T.mint;
    ctx.lineWidth = 2 / camera.scale;
    ctx.stroke();
    G.editVertices(selected).forEach((pt, index) => circle(pt.x, pt.y, 6 / camera.scale, DB.editor.vertex === index ? T.gold : '#112b28', T.mint));
    for (const handle of DB.editor.curveHandles(selected)) {
      const a = G.editVertices(selected)[handle.index],
        b = G.editVertices(selected)[(handle.index + 1) % selected.points.length];
      line(a, handle.point, '#85b8f633', 1 / camera.scale);
      line(b, handle.point, '#85b8f633', 1 / camera.scale);
      circle(handle.point.x, handle.point.y, 4 / camera.scale, '#162c40', T.blue);
    }
    const rot = DB.editor.rotationHandle(selected),
      top = G.worldPoint(selected, {
        x: 0,
        y: -selected.h / 2
      });
    line(top, rot, T.mint, 1 / camera.scale);
    circle(rot.x, rot.y, 6 / camera.scale, '#12232c', T.blue);
    label(selected.id, selected.x + selected.w / 2 + 10 / camera.scale, selected.y, T.mint, 10 / camera.scale);
    if (selected.motion) {
      const end = {
        x: selected.x + selected.motion.dx,
        y: selected.y + selected.motion.dy
      };
      ctx.setLineDash([5 / camera.scale, 5 / camera.scale]);
      line(selected, end, T.blue, 2 / camera.scale);
      circle(end.x, end.y, 6 / camera.scale, T.blue);
    }
    ctx.restore();
  }
  function draw(now) {
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    updateCamera(dt);
    DB.brush.begin(camera,width,height,dt);
    ctx = DB.brush.surface(screen);
    ctx.fillStyle = DB.world.definition.background || T.bg;
    ctx.fillRect(0, 0, width, height);
    DB.painting.back(ctx, camera, width, height);
    DB.brush.lay(screen,false);
    ctx=DB.brush.surface(screen);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);
    if (DB.value('view.grid') || DB.editor.active) {
      const step = 100,
        minX = camera.x - width / camera.scale / 2,
        minY = camera.y - height / camera.scale / 2;
      ctx.fillStyle = '#6d88a524';
      for (let x = Math.floor(minX / step) * step; x < minX + width / camera.scale; x += step) for (let y = Math.floor(minY / step) * step; y < minY + height / camera.scale; y += step) ctx.fillRect(x, y, 1.5 / camera.scale, 1.5 / camera.scale);
    }
    for (const area of DB.world.definition.labels || []) label(area.text, area.x, area.y, area.color || '#687a9488', 14);
    for (const i of DB.world.items) {
      if (i.broken) continue;
      const bound = G.bounds(i),
        min = toScreen({
          x: bound.minX,
          y: bound.minY
        }),
        max = toScreen({
          x: bound.maxX,
          y: bound.maxY
        });
      if (max.x < 0 || min.x > width || max.y < 0 || min.y > height) continue;
      if (!DB.painting.item(ctx, i)) item(i);
      if (DB.value('debug.bounds')) {
        path(G.points(i));
        ctx.strokeStyle = T.pink;
        ctx.lineWidth = 1 / camera.scale;
        ctx.stroke();
      }
    }
    waves = waves.filter(wave => wave.age < wave.duration);
    for (const wave of waves) {
      wave.age += dt;
      const progress = DB.clamp(wave.age / wave.duration, 0, 1);
      ctx.save();
      ctx.translate(wave.x, wave.y);
      ctx.rotate(Math.atan2(wave.normal.x, -wave.normal.y));
      ctx.globalAlpha = (1 - progress) * 0.7;
      ctx.strokeStyle = '#ff7185';
      ctx.fillStyle = '#ff718522';
      ctx.lineWidth = 2 / camera.scale;
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(1, wave.radius * progress), 4 + 14 * Math.sin(progress * Math.PI), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    DB.painting.scene(ctx);
    blob();
    fx = fx.filter(f => f.life > 0);
    for (const f of fx) {
      f.life -= dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 700 * dt;
      ctx.globalAlpha = DB.clamp(f.life, 0, 1);
      circle(f.x, f.y, 2, f.color || T.gold);
    }
    ctx.globalAlpha = 1;
    DB.painting.front(ctx, camera, width, height);
    if (DB.editor.active) editOverlay();
    ctx.restore();
    DB.brush.lay(screen,true);
    ctx=screen;
    DB.painting.veil(ctx, camera, width, height);
    overlays();
    DB.guide.draw(ctx, width, height);
    const p = DB.world.player;
    document.getElementById('status').textContent = (DB.editor.active ? 'EDIT' : DB.app.paused ? 'PAUSED' : (p.mode?.id === 'spin' ? 'SPIN · ' + (p.mode.sticky ? 'STICKY' : 'FREE') : p.mode?.id.toUpperCase()) || (p.attachment ? 'ENGAGED' : p.adhesion ? 'CRAWL' : p.grounded ? 'GROUND' : 'AIR')) + ' · ' + Math.max(0, (DB.settings.get('jump.budget')?.value || 0) - p.jumps) + ' jumps · ' + (p.mode?.id === 'tether' ? 'tap anywhere to release' : p.held ? 'holding orb · drag blob to throw' : DB.input.skill);
    if (DB.app.paused && !DB.app.devOpen && !DB.editor.active && !document.getElementById('modal').open) {
      ctx.textAlign = 'center';
      label('PAUSED', width / 2, height / 2, T.mint, 18);
      label('Use  ▶  to resume', width / 2, height / 2 + 26, T.muted, 11);
      ctx.textAlign = 'left';
    }
  }
  DB.events.on('world:loaded', () => {
    fx = [];
    waves = [];
    if (DB.world.player) {
      camera.x = DB.world.player.x;
      camera.y = DB.world.player.y;
    }
  });
  DB.events.on('player:respawn', () => {
    fx = [];
    waves = [];
    camera.x = DB.world.player.x;
    camera.y = DB.world.player.y;
  });
  DB.events.on('surface:broken', p => {
    for (let i = 0; i < 18; i++) fx.push({
      x: p.x,
      y: p.y,
      vx: (Math.random() - .5) * 350,
      vy: (Math.random() - .7) * 350,
      life: .6 + Math.random() * .5
    });
  });
  DB.events.on('slam:impact', impact => {
    waves.push({
      ...impact,
      age: 0,
      duration: 0.45
    });
    for (let i = 0; i < 24; i++) fx.push({
      x: impact.x,
      y: impact.y - 2,
      vx: (Math.random() - 0.5) * 440,
      vy: -50 - Math.random() * 220,
      life: 0.3 + Math.random() * 0.35,
      color: '#ff7185'
    });
  });
  return {
    camera,
    updateCamera,
    toScreen,
    toWorld,
    resize, draw
  };
})();
