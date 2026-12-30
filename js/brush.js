'use strict';

DB.brush = (() => {
  // Brush growth follows camera travel. Idle frames never reseed the texture.
  let previous, distance = 0, wet = 0, left, right, top, bottom;
  const hash = n => Math.abs(Math.sin(n * 217.31) * 3179.21) % 1;
  const stamps = new Map();
  function begin(cam,w,h,dt) {
    left = cam.x - w/(2*cam.scale);
    right = 2*cam.x-left;
    top = cam.y-h/(2*cam.scale);
    bottom = 2*cam.y-top;
    const delta = previous ? Math.hypot(cam.x-previous.x, cam.y-previous.y) : 0;
    previous = {x:cam.x, y:cam.y};
    if (!DB.value('view.brush') || DB.editor.active || delta > 260) { wet = 0; return; }
    if (delta > .025) distance += delta;
    wet = Math.min(1, wet * Math.exp(-7*Math.max(0,dt)) + delta*.055);
    if (wet < .015) wet = 0;
  }
  function stamp(color) {
    if (stamps.has(color)) return stamps.get(color);
    const pad = document.createElement('canvas');
    pad.width = 128; pad.height = 36;
    const g = pad.getContext('2d');
    g.fillStyle = color;
    for (let k=0;k<42;k++) {
      const y = hash(k+7)*32+2;
      const taper = Math.abs(y-18);
      const x = hash(k+53)*15+taper*.65, end = 126-hash(k+16)*24-taper;
      g.globalAlpha = .18+hash(k+67)*.64;
      g.beginPath();
      g.moveTo(x,y);
      g.quadraticCurveTo(62,y-6,end,y+1);
      g.lineTo(84,y+1);
      g.lineTo(end-10,y+2);
      g.quadraticCurveTo(62,y-1,x,y+hash(k)*4);
      g.fill();
    }
    stamps.set(color,pad);
    return pad;
  }
  function stroke(c, x,y, seed, len, width, pigment, strength) {
    const t = (distance/92 + hash(seed+71))%1;
    const spread = 1 - (1-t)**4;
    c.save();
    c.translate(x,y);
    c.rotate((hash(seed+4)-.6)*.95);
    c.globalAlpha *= wet * strength * Math.sin(Math.PI*t)**.65;
    c.drawImage(stamp(pigment), -len*.42, -width/2, len*spread, width);
    c.restore();
  }
  function deck(c,b,palette,ceiling) {
    if (!wet) return;
    // Already clipped to the painted polygon, in deck-local coordinates.
    const y0 = ceiling ? b.maxY-bottom : top-b.minY;
    const y1 = ceiling ? b.maxY-top : bottom-b.minY;
    const step = matchMedia('(pointer: coarse)').matches ? 52 : 40;
    const endX = Math.min(right-b.minX+62,b.maxX-b.minX+40);
    const endY = Math.min(y1+32,b.maxY-b.minY,245);
    for (let x=Math.max(0, Math.floor((left-b.minX-74)/step)*step);x<endX;x+=step) {
      for(let y=Math.max(0,Math.floor((y0-30)/24)*24);y<endY;y+=24) {
        const seed = 42+x*3+y*5.13;
        const tone = hash(seed+9);
        stroke(c,x+hash(seed)*step,y+hash(seed+2)*24,seed,42+hash(seed+7)*59,
          10+hash(seed+1)*21,palette[tone<.18 ? 0 : tone<.55 ? 1 : 2], y===0 ? .63 : .36);
        if (!y) stroke(c,x,4+hash(seed)*7,seed+8,56,7,palette[0],.82);
      }
    }
  }
  function body(c,a,rx,ry,base,accent) {
    if (!wet) return;
    c.save();
    c.beginPath(); c.ellipse(0,0,rx,ry,0,0,Math.PI*2); c.clip();
    for (let k=0;k<15;k++) {
      const n = k + a.home;
      stroke(c,(hash(n)-.5)*rx*2,(hash(n+36)-.5)*ry*2,n,27,5+hash(n+52)*9,k%3 ? base : accent,.85);
    }
    c.restore();
  }
  const mask = document.createElement('canvas');
  const g = mask.getContext('2d', {alpha:false});
  function lightField(c,w,h,lights,scale) {
    if (!lights.length) return;
    const mw = Math.ceil(w/4), mh = Math.ceil(h/4);
    if (mask.width !== mw || mask.height !== mh) { mask.width = mw; mask.height = mh; }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0,0,mw,mh);
    // Opaque gradients and a component-wise maximum give one exposure per pixel.
    g.globalCompositeOperation = 'lighten';
    for (const lamp of lights) {
      const s = DB.render.toScreen(lamp);
      const x=s.x/4, y=s.y/4, r=lamp.r*scale/4;
      if (x+r<0 || y+r<0 || x-r>mw || y-r>mh) continue;
      const grad = g.createRadialGradient(x,y,0,x,y,r);
      const f = Math.min(1, lamp.life/Math.min(.82,lamp.total));
      for (const [at,k] of [[0,1],[.16,.73],[.5,.32],[1,0]]) {
        grad.addColorStop(at,'rgb('+[235,185,94].map(v=>Math.round(v*f*k)).join(',')+')');
      }
      g.fillStyle=grad;
      g.fillRect(x-r,y-r,r*2,r*2);
    }
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = .73;
    c.drawImage(mask,0,0,mw*4,mh*4);
    c.restore();
  }
  return {begin,deck,body,lightField};
})();
