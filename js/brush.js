'use strict';

DB.brush = (() => {
  // Brush masks are generated once. Each impression samples the painted layer itself,
  // including alpha at silhouettes. No pixel readback or cross-origin texture upload.
  const paper = () => document.createElement('canvas').getContext('2d');
  const layer = paper(), print = paper();
  const grain = [paper(),paper()];
  let previous, phase = 0, speed = 0, force = 0, w, h, cam, enabled;
  let seed = 8237;
  function next() {
    seed = Math.imul(seed,1664525)+1013904223|0;
    return (seed>>>0)/4294967296;
  }
  let finish, patterns;
  let quality=matchMedia('(pointer: coarse)').matches ? 1.15:1.4;
  let slowTime=0;
  function prepare(style) {
    finish=style;
    seed=8237;
    const chalk=style==='chalk', hatch=style==='hatch';
    for (const [i,g] of grain.entries()) {
      const size = 512;
      g.canvas.width = g.canvas.height = size;
      g.strokeStyle = '#fff';
      for (let k=0;k<1950;k++) {
        const x = next()*size, y = next()*size;
        const a = hatch ? (k%2?.8:-.8) : .32*Math.sin(x*.024+y*.02) + (i ? -.42 : .35) + next()*.35;
        const len = 5+next()*28, width = next()*7+1;
        for (const u of [x,x+(x<256?size:-size)]) for (const v of [y,y+(y<256?size:-size)]) {
          if (u < -42 || u > size+42 || v < -42 || v>size+42) continue;
          g.save();
          g.translate(u,v); g.rotate(a);
          if (chalk) {
            for(let j=0;j<18;j++){
              g.fillStyle='rgba(255,255,255,'+(.15+next()*.68)+')';
              g.beginPath();
              g.ellipse((next()-.5)*len,(next()-.5)*9,1+next()*3,.55+next()*1.8,0,0,Math.PI*2);
              g.fill();
            }
            g.restore();
            continue;
          }
          for (let n=-3;n<=3;n+=hatch?3:1) {
            g.globalAlpha = .25+next()*.65;
            g.lineWidth = hatch ? 1.15 : .45+next()*1.6;
            g.beginPath();
            const dy=hatch ? n : n*width/6;
            g.moveTo(-len*.55+next()*5,dy);
            if(hatch)g.lineTo(len,dy);
            else g.quadraticCurveTo(0,dy-1.7,len*.62-next()*4,dy+.8);
            g.stroke();
          }
          g.restore();
        }
      }
    }
    patterns = grain.map(g=>print.createPattern(g.canvas,'repeat'));
  }
  function begin(camera,width,height,dt) {
    cam=camera; w=width; h=height;
    enabled=DB.value('view.brush') && DB.expedition.active() && !DB.editor.active;
    const p=DB.world.player;
    const current={x:cam.x,y:cam.y,px:p.x,py:p.y,room:DB.world.definition.id};
    const step=Math.max(.001,dt);
    if (previous && previous.room===current.room && enabled && !DB.app.paused) {
      const travel=Math.hypot(cam.x-previous.x,cam.y-previous.y);
      const stride=Math.hypot(p.x-previous.px,p.y-previous.py);
      const target=Math.min(1,(travel+.26*stride)/(step*225));
      speed+=(target-speed)*(1-Math.exp(-(target>speed ? 14 : 6)*step));
      force+=(speed-force)*(1-Math.exp(-10*step));
      if (speed<.003 && force<.006) force=speed=0;
      phase+=step*force*5;
    } else if (!DB.app.paused) speed=force=0;
    previous=current;
    if (!enabled) return;
    if (finish!==DB.value('view.finish')) prepare(DB.value('view.finish'));
    if (!DB.app.paused && quality>.86) {
      slowTime=Math.max(0,slowTime+(dt>.034?dt:-dt*.7));
      if(slowTime>.55) {
        slowTime=0;
        quality=Math.max(.85,quality-.2);
      }
    }
    const res=Math.min(quality,devicePixelRatio||1,Math.sqrt(1250000/(w*h)));
    const widthPx=Math.round(w*res),heightPx=Math.round(h*res);
    for (const g of [layer,print]) {
      if (g.canvas.width!==widthPx || g.canvas.height!==heightPx) {
        g.canvas.width=widthPx;g.canvas.height=heightPx;
      }
      g.setTransform(widthPx/w,0,0,heightPx/h,0,0);
    }
  }
  function surface(target) {
    if (!enabled) return target;
    layer.clearRect(0,0,w,h);
    return layer;
  }
  function lay(target,front) {
    if (!enabled) return;
    target.drawImage(layer.canvas,0,0,w,h);
    const drift=front?1:.57;
    const strength=(front ? .84 : 1.13)*(finish==='hatch' ? 1.68 : finish==='chalk' ? 1.35 : 1);
    const mobile=matchMedia('(pointer: coarse)').matches;
    const passes=mobile || quality<1 || !force ? 1:2;
    for (let n=0;n<passes;n++) {
      const t=phase*drift+n*2.66+(front?0:1.1);
      const size=(front ? .97 : 1.18)*(finish==='chalk' ? .83 : 1);
      const x=(cam.x*drift*cam.scale-w/2+Math.sin(t)*force*2)/size;
      const y=(cam.y*drift*cam.scale-h/2+Math.cos(t)*force*1.5)/size;
      print.save();
      print.globalCompositeOperation='copy';
      print.scale(size,size);
      print.translate(-x,-y);
      print.fillStyle=patterns[(n+Number(front))%2];
      print.fillRect(x-2,y-2,w/size+4,h/size+4);
      print.restore();
      print.save();
      print.globalCompositeOperation='source-in';
      const dx=strength*(1.25+force*(.9+Math.sin(t)*2.3))*(n?-1:1);
      const dy=strength*(.58+force*Math.cos(t)*1.75);
      print.drawImage(layer.canvas,dx,dy,w,h);
      print.restore();
      target.save();
      target.globalAlpha=n ? .53*force : .42+.31*force;
      target.drawImage(print.canvas,0,0,w,h);
      target.restore();
    }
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
  return {begin,surface,lay,lightField};
})();
