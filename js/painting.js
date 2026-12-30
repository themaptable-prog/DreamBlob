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
    habitat(r,cam,w,h);
  }
  const atlas = new Image();
  atlas.src='relics.png';
  const cuts=[[0,14,509,473],[523,8,486,479],[1026,72,510,415],[0,648,509,293],[516,535,496,417],[1028,533,507,426]];
  function relic(n,x,y,w,h,opacity=1,flip=1) {
    if (!ready(atlas)) return;
    c.save();
    c.translate(x,y);c.scale(flip,1);
    c.globalAlpha *= opacity;
    c.drawImage(atlas,...cuts[n],-w/2,-h,w,h);
    c.restore();
  }
  // Fragments of the original drive, the settlement and its later growth.
  const sets={
    wake:[[0,38,189],[4,293,130],[3,518,200],[2,986,181],[4,1765,94]],
    weave:[[0,500,164],[2,895,144],[0,1390,229],[4,2070,188]],
    court:[[3,336,240],[0,774,333],[2,1360,407]],
    hollow:[[4,303,105],[3,832,217],[4,1125,296],[4,1454,148]],
    loft:[[0,214,284],[4,716,274],[3,939,320],[4,1210,329]],
    vent:[[0,381,233],[0,563,314],[2,1110,210]],
    cistern:[[0,384,239],[3,1098,312],[4,1505,285]],
    bell:[[0,482,280],[2,987,388],[0,1474,263]],
    relay:[[0,229,162],[2,1258,413],[5,1897,188]],
    kiln:[[2,252,163],[0,813,276],[0,1600,238]],
    crown:[[5,483,192],[0,1020,379],[5,1622,345]],
    mill:[[2,300,138],[0,870,321],[2,1208,302]],
    eye:[[2,1268,594],[5,1683,175]],
    loom:[[0,540,344],[3,1120,222],[0,1797,155]],
    seal:[[0,218,325],[2,853,435],[0,1482,325]],
    well:[[5,196,222],[4,827,212],[5,1260,396]],
    seep:[[5,540,258],[3,1178,219],[5,1850,135]],
    shelter:[[0,325,215],[4,608,181],[0,1631,377]],
    ossuary:[[5,641,207],[5,1271,378],[4,1538,102]],
    heart:[[5,635,343],[2,1545,644],[5,1987,278]]
  };
  function habitat(r,cam,w,h) {
    const colors=theme(), t=exp.state.clock;
    c.save();
    c.translate(w/2,h/2); c.scale(cam.scale,cam.scale); c.translate(-cam.x,-cam.y);
    const left=cam.x-w/(2*cam.scale),right=2*cam.x-left;
    for (const [n,x,width] of sets[r.id]||[]) {
      if (x+width<left || x-width>right) continue;
      const height=width*cuts[n][3]/cuts[n][2];
      relic(n,x,r.floor+6,width,height,n===4?.87:n===3?.5:.66,x%2?1:-1);
      if(n===4) shine(x,r.floor-height*.55,width*.48,'#ffb848',.23);
    }
    for(let x=0;x<r.width+140;x+=119) {
      if(x<left-180 || x>right+180)continue;
      const j=x+r.floor, sz=64+rnd(j)*102;
      relic(r.art===2 && rnd(j)<.36 ?5:3,x,r.floor+7,sz,sz*(.23+rnd(j+1)*.23),.79,rnd(x)>.5?1:-1);
    }
    if (['cistern','court','well'].includes(r.id)) {
      for(let k=0;k<95;k++) {
        const x=r.width*(.18+.64*rnd(k+7));
        const y=(t*(106+rnd(k)*130)+k*617)%r.floor;
        line(x,y,x-1,y+8,'#adf5f963',.9);
        if(y>r.floor-30) oval(x,r.floor-2,15*(1-(r.floor-y)/30),1,null,0,'#c7f5ff8c');
      }
    }
    c.restore();
    c.save();
    c.scale(cam.scale,cam.scale);
    c.translate(w/2/cam.scale-cam.x*.76,h/2/cam.scale-cam.y*.8);
    for (let k=0;k<17;k++) {
      const x=k*164+rnd(k)*84;
      const y=30+rnd(k+6)*r.floor*.44;
      c.beginPath(); c.moveTo(x-174,-32);
      c.quadraticCurveTo(x,y*1.45,x+109,-31);
      c.strokeStyle='#07131c94'; c.lineWidth=1+3*rnd(x+1);c.stroke();
      line(x,-90,x,y,'#07151eaa',1.8);
      if(k%3===0) {
        oval(x,y,4,12,'#12232d',0,'#bc996e',.8);
        oval(x,y+3,1.8,5,colors[0]);
        shine(x,y,34,colors[0],.32);
      }
    }
    c.restore();
  }
  function pathChip(side,dir,j,out,colors,f) {
    c.fillStyle=colors[2];c.beginPath();
    c.moveTo(side-dir*8,j-7);c.lineTo(out,j-4);
    c.lineTo(out-dir*2,j+3);c.lineTo(side-dir*10,j+9);c.fill();
    line(out,j-4,side-dir*7,j+4,colors[1],2);
    if(f>.71) leaf(out,j,5+7*f,dir*1.35,colors[1]);
  }
  function fringe(i,b,ceiling) {
    const colors=theme(), width=b.maxX-b.minX;
    c.save();
    c.translate(b.minX,ceiling?b.maxY:b.minY);
    if(ceiling)c.scale(1,-1);
    const {x:cx,scale}=DB.render.camera;
    const extent=innerWidth/(2*scale)+50;
    const end=Math.min(width,cx-b.minX+extent);
    const first=Math.max(0,Math.floor((cx-b.minX-extent)/7)*7);
    for(let x=first;x<end;x+=7) {
      const k=x+i.w;
      const a=rnd(k);
      const h=(ceiling?7:3)*a+.4;
      const bend=9*rnd(k+12)-5;
      c.fillStyle=colors[a>.55 ? 2:1]+'b8';
      c.beginPath();c.moveTo(x-8,2);c.quadraticCurveTo(x+bend,-h*1.7,x+9,1);c.lineTo(x+4,3);c.fill();
      line(x+bend,-h,x+6,0,colors[0]+'aa',1.15);
      if(a>(ceiling?.87:.94)) {
        const len=(ceiling?41:15)*rnd(k+38)+5;
        line(x,0,x+bend,-len,colors[2],1.9);
        for(let j=0;j<4;j++) leaf(x+bend*j/4,-len*j/4,4+9*rnd(k+j),j%2?.96:-1,colors[j===3?0:1]);
        if(a>.96) oval(x+bend,-len,1.5,3,'#ffd694');
      }
    }
    if (!i.deck && i.h>53) {
      for (const side of [0,width]) {
        const dir=side?1:-1;
        for(let j=4;j<Math.min(210,i.h);j+=8) {
          const f=rnd(j+side+width),out=side+dir*(1+f*6);
          pathChip(side,dir,j,out,colors,f);
        }
      }
    }
    if(ceiling && width>110) {
      relic(3,26,16,121,40,.65);
      relic(3,width-29,16,115,49,.64,-1);
    }
    c.restore();
  }
  function shadow(cam,w,h,r) {
    const a=DB.render.toScreen({x:0,y:0}), b=DB.render.toScreen({x:r.width,y:r.floor+148});
    function fade(x,y,u,v) {
      const g=c.createLinearGradient(x,y,u,v);
      g.addColorStop(0,'#01050900'); g.addColorStop(.58,'#010509a6'); g.addColorStop(1,'#010409');
      c.fillStyle=g; c.fillRect(0,0,w,h);
    }
    if(a.x>-60)fade(a.x+58,0,a.x-15,0);
    if(b.x<w+60)fade(b.x-58,0,b.x+15,0);
    if(a.y>-78)fade(0,a.y+77,0,a.y-5);
    if(b.y<h+100)fade(0,b.y-98*cam.scale,0,b.y+6);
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
    if (ceiling && !i.pinch) {
      const shadow=c.createLinearGradient(0,25,0,Math.max(100,h*.58));
      shadow.addColorStop(0,'#02061000');shadow.addColorStop(1,'#020610f9');
      c.fillStyle=shadow;c.fillRect(0,0,w,h);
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
    c.restore();
    c.save();
    c.lineJoin = 'round';
    c.beginPath();
    pts.forEach((p, n) => n ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
    c.closePath();
    c.strokeStyle = i.pinch ? '#ffcf84' : colors[0] + '46';
    c.lineWidth = i.pinch ? 2.2 : 1.45;
    c.stroke();
    c.restore();
    if (!i.boundary && !i.shutter && !i.points && !i.motion && !i.pinch && i.material==='solid') fringe(i,b,ceiling);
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
    if (ready(atlas)) {
      relic(1,0,3,148,142);
      oval(0,-2,28,3,col+'72');
    } else for (let i = 0; i < 4; i++) {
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
    const {save, clock} = exp.state;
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
    if (DB.wildlife.draw(c,a,clock)) {
      c.restore();
      return;
    }
    if (a.type === 'plate') {
      const col = save.flags['weave-lock'] ? '#8cffe4' : '#ffb25c';
      oval(0, 4, 44, 6, '#513c25', 0, col, 2);
      oval(0, 0, 30, 4, col);
      shine(0, 0, 58, col);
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
      for (const a of actors) {
        const screen=DB.render.toScreen(a);
        if (a.boss || (screen.x>-210 && screen.x<innerWidth+210 && screen.y>-210 && screen.y<innerHeight+210)) actor(a);
      }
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
      {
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
      const y = r.floor + 112 + rnd(x) * 66;
      relic(r.art===2?5:3,x,y+22,232,105,.86);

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
      shadow(cam,w,h,r);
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
