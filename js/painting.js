'use strict';

DB.painting = (() => {
  const original = new Image(),
    ruins = new Image(),
    tiles = new Image();
  original.src = 'world.png';
  ruins.src = 'ruins.png';
  tiles.src = 'deck.png';
  const ready = i => i.complete && i.naturalWidth > 0;
  const tau = Math.PI * 2,
    exp = DB.expedition;
  const themes = [['#8ee2ca', '#265d59', '#0d3035'], ['#eab273', '#855842', '#271f21'], ['#f39bbb', '#7b436f', '#291e37'], ['#f2d7a2', '#635443', '#121e2b']];
  const rnd = n => Math.abs(Math.sin(n * 751.676) * 932.7) % 1;
  let c;
  const theme = () => themes[DB.world.definition.art || 0];
  function oval(x, y, w, h, color, angle = 0, stroke = null, lw = 1) {
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, tau);
    if (color) {
      c.fillStyle = color;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = lw;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function line(x, y, u, v, color, w = 1) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function shine(x, y, r, col, alpha = .48) {
    c.save();
    c.globalAlpha *= alpha;
    c.globalCompositeOperation = 'screen';
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(.42, col + '65');
    g.addColorStop(1, col + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  function leaf(x, y, len, angle, color) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(-len * .29, -len * .42, len * .16, -len);
    c.quadraticCurveTo(len * .23, -len * .3, 0, 0);
    c.fill();
    line(0, 0, len * .12, -len * .82, '#a4d6be24', len * .021);
    c.restore();
  }
  function back(ctx, cam, w, h) {
    c = ctx;
    if (!exp.active()) return;
    const r = DB.world.definition,
      variant = {
        court: 2,
        well: 2,
        cistern: 2,
        shelter: 1,
        hollow: 1,
        heart: 3,
        ossuary: 3,
        crown: 0,
        eye: 0
      }[r.id],
      j = variant ?? r.art,
      backdrop = variant == null ? original : ruins;
    if (ready(backdrop)) {
      const sw = backdrop.naturalWidth / 2,
        sh = backdrop.naturalHeight / 2,
        s = Math.max(w / sw, h / sh) * 1.26;
      const dx = (w - sw * s) * (.12 + .76 * cam.x / r.width),
        dy = (h - sh * s) * (.08 + .84 * cam.y / r.height);
      c.drawImage(backdrop, sw * (j % 2) + 4, sh * Math.floor(j / 2) + 4, sw - 8, sh - 8, dx, dy, sw * s, sh * s);
    }
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#08112055');
    g.addColorStop(.5, '#0f223024');
    g.addColorStop(1, '#07121c99');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.save();
    c.scale(cam.scale, cam.scale);
    c.translate(w / 2 / cam.scale - cam.x * .65, h / 2 / cam.scale - cam.y * .62);
    for (let x = -240; x < r.width + 500; x += 670) {
      c.strokeStyle = '#06151d70';
      c.lineWidth = 24;
      c.beginPath();
      c.moveTo(x, 1100);
      c.lineTo(x, 280);
      c.bezierCurveTo(x, -70, x + 650, -70, x + 650, 280);
      c.lineTo(x + 650, 1100);
      c.stroke();
      line(x + 11, 280, x + 11, 1000, '#dfc49733', 4);
      for (let i = 0; i < 7; i++) {
        const u = x + 17 + i * 22,
          v = 60 + rnd(x + i) * 240;
        line(u, -220, u, v, '#08171e99', 1 + i % 3);
        if (i % 2) oval(u, v, 4, 12, '#102129aa');
      }
    }
    c.restore();
  }
  function deck(i) {
    const r = DB.world.definition,
      colors = theme(),
      b = DB.geometry.bounds(i),
      pts = DB.geometry.points(i);
    const x = b.minX,
      y = b.minY,
      w = b.maxX - x,
      h = b.maxY - y;
    c.save();
    c.beginPath();
    pts.forEach((p, n) => n ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
    c.closePath();
    c.fillStyle = '#060e18';
    c.fill();
    c.clip();
    const ceiling = i.soffit || i.id === '@room/ceiling',
      side = i.boundary && i.w === 160;
    c.translate(x, ceiling ? y + h : y);
    if (ceiling) c.scale(1, -1);
    if (ready(tiles)) {
      const k = r.art === 3 ? 1 : r.art || 0,
        sw = tiles.naturalWidth,
        sh = tiles.naturalHeight / 3;
      const offsets = [.047, .086, .121],
        sy = sh * (k + offsets[k]),
        th = sh * (.965 - offsets[k]),
        dw = 940,
        dh = Math.min(235, Math.max(70, h));
      for (let j = 0; j < w; j += dw) {
        c.save();
        c.translate(j, 0);
        if (j / dw % 2) {
          c.translate(dw, 0);
          c.scale(-1, 1);
        }
        c.drawImage(tiles, 0, sy, sw, th, 0, 0, dw, dh);
        c.restore();
      }
      if (side) {
        c.fillStyle = '#08131dc2';
        c.fillRect(0, 0, w, h);
        for (let k = 0; k < h; k += 100) {
          line(0, k, w, k, '#88796244', 4);
          line(w * .5, k, w * .5, k + 80, '#293441', 12);
        }
      }
    }
    if (i.deck) {
      const bottom = c.createLinearGradient(0, 0, 0, h);
      bottom.addColorStop(0, '#050d1500');
      bottom.addColorStop(1, '#050d15ce');
      c.fillStyle = bottom;
      c.fillRect(0, 0, w, h);
    }
    if (i.shutter) {
      c.fillStyle = '#352727';
      c.fillRect(0, 0, w, h);
      for (let k = 0; k < h; k += 32) {
        line(2, k + 4, w - 2, k + 24, '#956347', 13);
        line(2, k + 2, w - 2, k + 22, '#f0b674', 1.5);
      }
      line(w * .5, 0, w * .5, h, '#191823', 11);
      oval(w * .5, h - 58, 13, 20, '#251928', 0, '#ecae5d', 3);
      oval(w * .5, h - 58, 5, 9, '#ffa269');
    }
    if (i.material === 'breakable') {
      c.fillStyle = '#94533288';
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 7; j++) line(j % 2 ? w * .4 : w * .65, h * j / 7, j % 2 ? w * .65 : w * .4, h * (j + 1) / 7, '#ffc278', 3);
    }
    if (i.material === 'bounce') for (let j = 10; j < w; j += 22) oval(j, 5, 12, 8, '#ff8584');
    if (i.motion) for (let j = 12; j < w; j += 27) oval(j, 14, 5, 3, '#fedb8a');
    DB.brush.deck(c,b,colors,ceiling);
    c.restore();
    c.save();
    c.lineJoin = 'round';
    c.beginPath();
    pts.forEach((p, n) => n ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
    c.closePath();
    c.strokeStyle = i.pinch ? '#ffcf84' : colors[0] + '9a';
    c.lineWidth = i.pinch ? 2.2 : 1.45;
    c.stroke();
    c.restore();
    if (i.boundary || i.shutter || i.points || i.motion || i.material !== 'solid') return;
    for (let j = 9; j < w - 4; j += 13) {
      const xx = x + j,
        yy = ceiling ? y + h : y,
        v = rnd(xx + i.y),
        dir = ceiling ? Math.PI : 0;
      if (v > .58) {
        for (let n = 0; n < 4; n++) leaf(xx, yy, 4 + v * 13 * rnd(j + n), dir + (n - 1.5) * .58, n % 2 ? colors[1] : colors[2]);
        if (v > .9) {
          line(xx, yy, xx + 1, yy + (ceiling ? 10 : -10), colors[0]);
          oval(xx + 1, yy + (ceiling ? 10 : -10), 2.5, 2, '#ffdc95');
        }
      }
    }
  }
  function item(ctx, i) {
    c = ctx;
    if (!exp.active() || DB.editor.active) return false;
    if (i.kind === 'surface') {
      if (i.id === '@room/floor') {
        c.fillStyle = '#060e18';
        c.fillRect(0, i.y - i.h / 2, i.w, i.h);
        return true;
      }
      deck(i);
      return true;
    }
    if (i.kind === 'anchor') {
      line(i.x, -10, i.x, i.y - 12, '#182124', 3);
      oval(i.x, i.y, 13, 16, '#1c2831', 0, '#c89965', 4);
      oval(i.x, i.y, 7, 10, null, 0, '#ffdd92', 1.4);
      return true;
    }
    if (i.kind === 'orb') {
      oval(i.x, i.y, 17, 17, '#253949', 0, '#dda878', 2);
      for (let n = -1; n < 2; n++) oval(i.x + n * 5, i.y, 3, 14, null, .45, '#cd8856', 1.2);
      oval(i.x - 5, i.y - 8, 5, 3, '#ffe2b0');
      return true;
    }
    return false;
  }
  function door(d) {
    const {
        clock,
        save,
        locked
      } = exp.state,
      open = exp.unlocked(d),
      col = open ? '#aafbe5' : '#efad70';
    c.save();
    c.translate(d.x, d.y);
    const near = Math.hypot(DB.world.player.x - d.x, DB.world.player.y - d.y + 33) < 88;
    for (let i = 0; i < 4; i++) {
      const w = 44 - i * 6;
      c.fillStyle = ['#0d1822', '#775744', '#142732', '#071520'][i];
      c.strokeStyle = i === 3 ? col : '#b99668';
      c.lineWidth = i === 3 ? 2 : 1;
      c.beginPath();
      c.moveTo(-w, 0);
      c.lineTo(-w, -56);
      c.bezierCurveTo(-w, -82, -w * .38, -101, 0, -109 + i * 6);
      c.bezierCurveTo(w * .38, -101, w, -82, w, -56);
      c.lineTo(w, 0);
      c.closePath();
      c.fill();
      c.stroke();
    }
    if (open) {
      shine(0, -41, 77, col, near ? .68 : .29);
      for (let n = 0; n < 8; n++) oval(Math.sin(n * 73) * 17, -(clock * 20 + n * 33) % 62, 1, 2, col);
    }
    if (d.to === 'heart') {
      for (let k = 0; k < 3; k++) oval((k - 1) * 14, -63, 4, 9, save.flags[['seed', 'sun', 'root'][k]] ? '#ffdf87' : '#131b2a', (k - 1) * .6, '#ffdc8e');
    }
    c.translate(0, -36 + Math.sin(clock * 3) * 2);
    if (open) {
      c.rotate((d.dir === 2 ? 1 : d.dir === -2 ? -1 : d.dir === -1 ? 2 : 0) * Math.PI / 2);
      line(-6, -9, 4, 0, col, 3);
      line(4, 0, -6, 9, col, 3);
    } else {
      for (let i = -1; i <= 1; i++) line(-22, i * 10 + 9, 22, i * 10 - 9, col, 3);
      if (locked?.d === d && locked.until > clock) shine(0, 0, 85, col);
    }
    c.restore();
  }
  function actor(a) {
    const {
        save,
        clock
      } = exp.state,
      t = clock + a.home * .1;
    c.save();
    c.translate(a.x, a.y);
    if (a.wind > 0) {
      if (a.type === 'bot') oval(0,0,88,88,'#ff692815',0,'#ff9954',2);
      else {
        const x = a.dir*(a.type === 'tainted' ? 151 : 93);
        line(0,5,x,5,'#ff74476b',6);
        for (const y of [-1,1]) line(x,5,x-a.dir*10,5+8*y,'#ff9864',2);
      }
      c.scale(1.19,.8);
    } else if (a.hurt > 0) {
      const amount = a.hurt/.33;
      c.rotate(-amount*a.recoil*.35);
      c.scale(1-amount*.28,1+amount*.22);
    } else if (a.rush > 0) c.scale(1.24,.87);
    if (['keeper', 'memory', 'bot'].includes(a.type) && Math.hypot(a.x - DB.world.player.x, a.y - DB.world.player.y) < 90) {
      oval(0, 0, 40 + Math.sin(clock * 5) * 3, 40 + Math.sin(clock * 5) * 3, null, 0, '#fff7a787', 1.5);
    }
    if (a.type === 'plate') {
      const col = save.flags['weave-lock'] ? '#8cffe4' : '#ffb25c';
      oval(0, 4, 44, 6, '#513c25', 0, col, 2);
      oval(0, 0, 30, 4, col);
      shine(0, 0, 58, col);
    } else if (a.type === 'moth') {
      for (const j of [-1, 1]) {
        oval(j * 8, -5, 6, 12, '#ffde98', j * (.65 + Math.sin(t * 9) * .52));
        oval(j * 6, 5, 4, 6, '#ee935b', -j * .57);
      }
      oval(0, 0, 2, 7, '#633a2c');
      shine(0, 0, 42, '#ffbf6f');
    } else if (a.type === 'source' || a.type === 'cradle') {
      for (let k = -4; k <= 4; k++) leaf(k * 3, 16, 30 + 16 * Math.cos(k), k * .38, '#327068');
      oval(0, 0, 16, 6, '#132a31', 0, '#93cdb7', 3);
      if (a.type === 'cradle') for (let j = -1; j <= 1; j++) oval(j * 11, -8, 7, 13, '#baddb4', j * .36);
    } else if (a.type === 'bubble') {
      oval(0, 0, 19, 19, '#9cffe632', 0, '#acf6ea', 1.4);
      oval(-7, -10, 6, 2, '#fbfff0', -.55);
      oval(9, 10, 5, 1.5, '#e999e6', -.6);
    } else if (a.type === 'keeper' || a.type === 'lens' || a.type === 'memory') {
      const lit = save.flags[a.key] || save.memories.includes(a.id),
        col = lit ? '#fff4a9' : '#ffb366';
      for (let n = -1; n <= 1; n++) line(n * 12, 40, n * 14, 3, '#422e27', 9);
      for (let n = 0; n < 8; n++) oval(Math.sin(n * tau / 8) * 24, Math.cos(n * tau / 8) * 24, 7, 13, '#23343b', -n * tau / 8, '#deb477', 1.25);
      oval(0, 0, 22, 22, '#0f1720', 0, col, 2);
      oval(0, 0, 8, 15, col, a.type === 'lens' ? Math.PI / 2 : 0);
      if (a.type === 'memory') line(-12, 0, 12, 0, '#131c27', 5);
      shine(0, 0, lit ? 136 : 60, col);
      if (a.vision > clock) {
        c.translate(0, -104);
        c.globalAlpha = .78;
        oval(0, 0, 93, 71, '#091629cf', 0, '#f7cb76', 1.5);
        if (a.id.startsWith('well')) {
          for (let i = -3; i <= 3; i++) leaf(0, 30, 60, i * .39, '#77cec2');
          oval(0, -14, 16, 21, '#ffcf89');
        } else {
          oval(31, -7, 37, 37, '#a7dccb');
          oval(39, -11, 34, 34, '#284655');
          for (let k = -2; k <= 2; k++) line(-69, 17, -15, 5 * k, '#ffcd8d', 2);
          line(-18, 0, 38, -6, a.id.startsWith('eye') ? '#ef778d' : '#ffcb7a', 5);
        }
      }
    } else if (a.type === 'bot') {
      const col = a.friendly ? '#97f6d3' : '#ff9964';
      for (const j of [-1, 1]) {
        line(0, 0, j * 31, 7, '#594338', 7);
        line(j * 31, 7, j * 34, -6, '#c5895d', 4);
      }
      oval(0, 1, 24, 19, '#433c36', 0, '#e3a76c', 3);
      DB.brush.body(c,a,24,19,'#a67550','#ffcc87');
      oval(0, -2, 18, 10, '#121923');
      oval(0, -2, 10, 4, col);
      shine(0, 0, 60, col);
      for (let i = -1; i <= 1; i++) line(i * 7, 19, i * 7, 23 + Math.sin(t * 9) * 3, col, 2);
    } else if (a.type === 'wisp') {
      if (a.aim) {
        line(0, 0, a.aim.x * 320, a.aim.y * 320, '#fe709881', 2);
        shine(0, 0, 100, '#fe335b', .8);
      }
      if (a.boss) c.scale(1.65, 1.65);
      c.rotate(Math.sin(t) * .34);
      for (let k = 0; k < 12; k++) {
        c.rotate(tau / 12);
        c.strokeStyle = k % 2 ? '#281632' : '#411e3e';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(8, 27, -13, 29, Math.cos(t * 3 + k) * 16, 37 + Math.sin(k + t * 2) * 13);
        c.stroke();
      }
      oval(0, 0, 22, 24, a.hurt > 0 ? '#fff7cb' : '#130f21', 0, '#ab547e', 2);
      DB.brush.body(c,a,22,24,'#762e62','#da729b');
      oval(0, 0, 12, 5, '#ffc2ad');
      oval(0, 0, 3, 6, '#441827');
      for (let n = 0; n < a.hp; n++) oval((n - (a.hp - 1) / 2) * 5, 13, 1, 2, '#ed6d96');
    } else {
      const passive = a.type === 'grazer',
        taint = a.type === 'tainted' && a.exposed <= 0;
      for (let k = -2; k <= 2; k++) line(k * 7, 5, k * 10 + Math.sin(t * 10 + k) * 4, 19, '#201924', 4);
      oval(0, 0, 23, 16, passive ? '#478983' : taint ? '#471d4f' : '#903e33', 0, taint ? '#ff7acd' : '#edb476', 1.5);
      for (let k = -2; k <= 2; k++) leaf(6 * k, -5, passive ? 15 : 24, k * .43, passive ? '#9adabc' : taint ? '#be498f' : '#fdac65');
      DB.brush.body(c,a,23,16,passive ? '#316059' : taint ? '#7e3667' : '#ca7045',passive ? '#aff5cf' : taint ? '#e596ec' : '#ffc680');
      if (!passive) for (let k=0;k<a.hp;k++) oval(k*7-3,13,2,1.5,'#fff2bf');
      oval(0, 3, 15, 7, '#291f2b');
      for (const j of [-1, 1]) oval(j * 6, 2, 2, 3, '#fff4c0');
      if (taint) oval(0, 0, 32, 27, '#45205a45', 0, '#ff9dd8', 2);
      if (a.exposed > 0) {
        shine(0, 0, 60, '#ffd994');
        c.strokeStyle = '#ffe791';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0,0,29,-tau/4,tau*(a.exposed/6-.25));
        c.stroke();
      }
      if (a.hurt > .12) oval(0,0,24,16,'#fff3cf9a');
    }
    c.restore();
  }
  function scene(ctx) {
    c = ctx;
    const {
      actors,
      shots,
      rings,
      beam,
      clock,
      sparks
    } = exp.state;
    if (exp.active()) {
      const r = DB.world.definition;
      const shutter = DB.world.items.find(i => i.shutter && !i.broken);
      if (shutter) for (const a of actors.filter(a => a.type === 'bot' || a.type === 'plate')) {
        const dy = r.floor - 58;
        c.save();
        c.setLineDash([4, 6]);
        line(shutter.x, dy, a.x, a.y, '#ffc56ea9', 2);
        c.restore();
      }
      for (const d of r.doors) door(d);
      for (const a of actors) actor(a);
    }
    if (DB.editor.active) return;
    for (const b of exp.state.bolts) {
      shine(b.x, b.y, 52, '#f65b92');
      oval(b.x, b.y, 10, 8, '#3a1438', clock * 5, '#ff94bf', 2);
    }
    c.save();
    for (const f of sparks) {
      c.globalAlpha = 1-f.age/.39;
      line(f.x,f.y,f.x-f.vx*.05,f.y-f.vy*.05,f.color,3.4);
    }
    c.restore();
    for (const s of shots) {
      shine(s.x, s.y, 54, '#ffca75');
      oval(s.x, s.y, 13, 6, '#fffbd3', Math.atan2(s.d.y, s.d.x));
    }
    for (const r of rings) {
      c.save();
      c.globalAlpha = 1 - r.age / r.duration;
      const size = r.r * r.age / r.duration;
      oval(r.x, r.y, size, size, r.color + '20', 0, r.color, 4);
      c.restore();
    }
    const p = DB.world.player;
    if (beam) {
      c.save();
      c.translate(beam.x, beam.y);
      c.rotate(Math.atan2(beam.d.y, beam.d.x));
      if (beam.charge < 1) {
        for (let j = -5; j <= 5; j++) line(0, 0, 125 * (1 - beam.charge), j * 10 * (1 - beam.charge), '#fffbc14b', 2);
      } else {
        for (const [w, col] of [[20, '#ffd47748'], [10, '#ffdf85cc'], [4, '#ffffdd']]) line(0, 0, beam.len, 0, col, w);
        shine(beam.len, 0, 110, '#ffdb67');
        if (beam.spin) oval(0, 0, 82, 82, '#ffff9c27', 0, '#fffab4', 3);
      }
      c.restore();
    }
    if (p.sunfall) shine(p.x, p.y, 95, '#ffd08c');
    if (p.mode?.id === 'booster' || p.burstUntil > DB.world.time) {
      const u = DB.geometry.unit(p.vx, p.vy);
      for (let n = 1; n <= 6; n++) oval(p.x - u.x * 11 * n, p.y - u.y * 11 * n, 15 - n * 2, 15 - n * 2, '#9ddfdb42');
    }
  }
  function front(ctx, cam, w, h) {
    c = ctx;
    if (!exp.active() || DB.editor.active) return;
    const r = DB.world.definition,
      {
        clock
      } = exp.state;
    for (let k = 0; k < 60; k++) {
      const x = rnd(k + 6) * r.width,
        y = rnd(k * 21) * r.floor;
      oval(x + Math.cos(clock * .6 + k) * 10, y + Math.sin(clock * .52 + k) * 14, 1.2, 1.6, '#ffe6a88a');
    }
    c.save();
    c.translate(cam.x * -.14, 0);
    for (let x = 40; x < r.width * 1.3; x += 216) {
      const y = r.floor + 88 + rnd(x) * 70;
      for (let j = -5; j < 6; j++) leaf(x + j * 5, y, 41 + rnd(x + j) * 68, j * .25, '#050e17da');
    }
    c.restore();
  }
  function skin(ctx, p) {
    c = ctx;
    c.save();
    c.beginPath();
    c.arc(0, 0, p.r, 0, tau);
    c.clip();
    const q = Math.floor((p.x + p.y) / 7);
    for (let j = 0; j < 48; j++) {
      const x = (rnd(j + q) * 2 - 1) * p.r,
        y = (rnd(j * 13 + q) * 2 - 1) * p.r;
      oval(x, y, 2 + rnd(j) * 6, 1.25, j % 2 ? '#ffffff1f' : '#19364310', -.58);
    }
    oval(-p.r * .42, -p.r * .64, p.r * .27, p.r * .088, '#ffffffb0', -.57);
    c.restore();
  }
  function veil(ctx, cam, w, h) {
    c = ctx;
    if (DB.editor.active) return;
    const {
      lights,
      beam,
      shots,
      fade,
      flash
    } = exp.state;
    if (exp.active()) {
      const r = DB.world.definition;
      const dark = DB.clamp(r.shade + .085 * Math.sin(cam.x * .005) - .07, .04, .68);
      c.fillStyle = 'rgba(5,8,21,' + dark + ')';
      c.fillRect(0, 0, w, h);
      const g = c.createRadialGradient(w * .5, h * .48, Math.min(w, h) * .23, w * .5, h * .48, Math.hypot(w, h) * .53);
      g.addColorStop(0, '#02081000');
      g.addColorStop(1, '#020914be');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    DB.brush.lightField(c,w,h,lights,cam.scale);
    for (const l of [...shots, ...(beam ? [beam] : [])]) {
      const s = DB.render.toScreen(l);
      shine(s.x, s.y, (l.r || 90) * cam.scale, '#ffdb8d', Math.min(.28, (l.life ?? 1) * .28));
    }
    if (flash > 0) {
      c.fillStyle = 'rgba(210,52,74,' + flash * .7 + ')';
      c.fillRect(0, 0, w, h);
    }
    if (fade > 0 && exp.active()) {
      c.fillStyle = 'rgba(3,10,17,' + fade / .38 + ')';
      c.fillRect(0, 0, w, h);
    }
    if (exp.active() && !DB.value('view.labels')) {
      for (let n = 0; n < 3; n++) oval(27 + n * 15, innerHeight - 29, 4.3, 7.5, n < 3 - (DB.world.player.wounds || 0) ? '#adf7d9' : '#192934', .38, '#91bbad');
    }
  }
  return {
    back,
    item,
    scene,
    front,
    skin,
    veil
  };
})();
