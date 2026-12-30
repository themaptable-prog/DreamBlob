'use strict';

DB.guide = (() => {
  const gold = '#ffe197', mint = '#9df5cd', blue = '#95d9ff', coral = '#ff987d';
  function draw(c,w,h) {
    if (DB.editor.active || DB.app.devOpen) return;
    const input = DB.input, b = input.zones().blob;
    const {timers, last, recovery} = DB.combat.meter();
    const {mouse, desktop, light, keys} = input.guide;
    const p = DB.world.player;
    const show = desktop && DB.value('view.guides') && !DB.app.paused;
    const zone = input.gesture?.zone || input.zoneAt(mouse,b);
    const limits = input.limits, drag = DB.value('input.drag');
    c.save();
    c.lineCap='round';
    function arc(x,y,r,color,alpha=1,dashed=false,fraction=1,width=1.5) {
      c.beginPath();
      c.setLineDash(dashed ? [4,6] : []);
      c.strokeStyle=color;
      c.globalAlpha=alpha;
      c.lineWidth=width;
      c.arc(x,y,r,-Math.PI/2,(fraction*2-.5)*Math.PI);
      c.stroke();
      c.setLineDash([]);
      c.globalAlpha=1;
    }
    function meter(y,ratio,col) {
      const x = (DB.value('view.labels') ? w-92 : 21);
      c.fillStyle='#09111fdd'; c.fillRect(x,y,57,5);
      c.fillStyle=col; c.fillRect(x+1,y+1,55*ratio,3);
    }

    if (timers.blast) meter(h-62,1-timers.blast/recovery.blast,'#ffb348');
    if (timers.focus) meter(h-69,1-timers.focus/recovery.focus,'#ffefbd');
    if (last && timers[last]) meter(h-48,1-timers[last]/recovery[last],coral);
    const g = light || input.gesture;
    const held = DB.carry.held();
    const action = held ? 'throw' : input.skill;
    const tether = input.tetherMode;
    const active = zone === 'blob' || zone === 'tether';
    const color = light ? gold : zone === 'tether' ? blue : mint;
    const squeeze = DB.expedition.squeezed;
    const beam = DB.expedition.state.beam;
    const pi = Math.PI;
    function jewel(x,y,a,r,col) {
      c.save(); c.translate(x,y); c.rotate(a);
      c.beginPath(); c.moveTo(-r,0); c.quadraticCurveTo(0,-r*.28,0,-r*.66);
      c.quadraticCurveTo(0,-r*.28,r,0); c.quadraticCurveTo(0,r*.28,0,r*.66);
      c.quadraticCurveTo(0,r*.28,-r,0); c.fillStyle=col; c.fill();
      c.restore();
    }
    function orbit(r,col,lit,outer) {
      c.save(); c.translate(b.x,b.y);
      const n=outer ? 8 : 4;
      const alpha=lit ? 1 : g ? .34 : .76;
      c.globalAlpha=alpha;
      for (let i=0;i<n;i++) {
        c.rotate(2*pi/n);
        const a=pi/n;
        c.beginPath(); c.arc(0,0,r,-a+.05,a-.05);
        c.strokeStyle='#02111ccd'; c.lineWidth=lit?4:2.4; c.stroke();
        c.strokeStyle=col; c.lineWidth=lit?2:1.2; c.stroke();
        c.beginPath(); c.arc(0,0,r+(outer?4:-4),-a*.55,a*.55);
        c.strokeStyle=col+'72'; c.lineWidth=1; c.stroke();
        jewel(r*Math.cos(a),r*Math.sin(a),a,lit?6:4,col);
      }
      c.restore();
    }
    if (!squeeze && zone!=='release' && !DB.app.paused) {
      const pointer = input.gesture;
      const chosen = pointer?.armed && pointer.inside ? 'blob' : pointer?.zone || (desktop ? zone : null);
      orbit(b.r,action==='spin'?'#e0bbff':mint,chosen==='blob',false);
      if (DB.enabled('tether')) orbit(b.outer,tether==='rope'?'#f9cb84':blue,chosen==='tether',true);
      if (pointer && active) {
        const angle=Math.atan2(pointer.y-b.y,pointer.x-b.x);
        const rr=pointer.inside ? b.r:b.outer;
        jewel(b.x+Math.cos(angle)*rr,b.y+Math.sin(angle)*rr,angle,8,pointer.inside?mint:blue);
      }
      if (g && active && !light && !g.armed && !held) arc(b.x,b.y,b.r+limits.arm,color,.58,true);
    }
    if (beam) arc(b.x,b.y,Math.max(14,b.r*.68),gold,.95,false,beam.remaining/DB.combat.light.duration,2.5);
    if (light && !squeeze) {
      const d = light.dir;
      const angle = Math.atan2(d.y,d.x);
      const f = Math.min(1,(performance.now()-light.t)/DB.combat.light.holdMs);
      const x=light.sx,y=light.sy;
      c.save();
      c.translate(x,y);
      c.rotate(angle);
      const len = Math.min(118,Math.hypot(light.x-x,light.y-y));
      c.beginPath(); c.moveTo(0,0); c.lineTo(Math.max(22,len),0);
      c.lineWidth=3; c.strokeStyle='#1a1421b0'; c.stroke();
      c.lineWidth=1.5; c.strokeStyle=gold; c.stroke();
      jewel(Math.max(22,len),0,0,7,gold);
      c.restore();
      arc(x,y,4,gold,.95);
      if (!light.kind) arc(x,y,10,gold,.9,false,f,2);
      jewel(b.x+d.x*(b.r+9),b.y+d.y*(b.r+9),angle,9,gold);
    }
    let hint = 'Drag the inner ring to '+action+'   ·   Outer band to '+tether+'   ·   Drag elsewhere to walk';
    if (zone==='release') hint = 'Click to detach   ·   W / S   Adjust rope';
    else if (squeeze) hint = 'A / D   Squeeze through or retreat';
    else if (light) {
      hint = light.kind==='focus' ? timers.focus ? 'Beam recovering' : 'Beam   ·   Drag to steer, release to lock' :
        light.kind==='pulse' ? 'Pulse   ·   Drag to aim' : 'Drag for pulses   ·   Hold still for beam';
    } else if (active && g) {
      const inside = g.inside;
      const name = zone === 'blob' ? action : tether;
      const distance = Math.hypot(g.x-b.x,g.y-b.y);
      let power = '';
      if (name === 'launch' && !inside) {
        const max = DB.value('launch.distance') * DB.render.camera.scale;
        arc(b.x,b.y,max,mint,.47,true);
        power = '  '+Math.round(Math.min(1,distance/max)*100)+'%';
      }

      const ready = Math.hypot(g.x-g.sx,g.y-g.sy) >= drag;
      const state = inside ? g.returned ? 'Release to cancel' : 'Drag out to aim' :
        !ready ? 'Drag farther' : timers[name] ? 'Recovering' : held ? 'Release to throw' :
        g.armed ? 'Release to cast or return to switch' : 'Release or cross dotted ring to arm switch';
      hint = name.toUpperCase()+power+'   ·   '+state;
    } else if (g && zone==='off') {
      const dx = g.x-g.sx, dy = g.y-g.sy;
      const t = performance.now()-g.t, flick = t <= DB.value('input.flickTime');
      const d = Math.hypot(dx,dy);
      const down = dy > Math.abs(dx)*1.25 && t <= DB.value('slam.swipeTime');
      arc(g.sx,g.sy,drag,mint);
      arc(g.sx,g.sy,DB.value('input.ref'),mint,.56,true);
      if (down || flick) arc(g.sx,g.sy,DB.value(down ? 'slam.swipeDistance' : 'input.flick'),gold,.9);
      hint = g.hover ? 'Hover' : g.rise ? 'Boost' : down && dy >= DB.value('slam.swipeDistance') ?
        (p.grounded ? 'Release to slap' : 'Release to slam') : flick && d>=DB.value('input.flick') && Math.abs(dx)>Math.abs(dy)*1.35 ?
        'Release to burst' : flick && dy<0 && d>=DB.value('input.flick') ? 'Release to jump' : d <= drag ? 'Drag to steer' :
        'Steering   ·   '+Math.round(Math.min(1,d/DB.value('input.ref'))*100)+'%';
    } else if (active) {
      hint = zone==='blob' ? 'Click to interact   ·   Drag to '+action+'   ·   Q swaps launch / spin' :
        'Drag to '+tether+'   ·   Return to blob to switch   ·   Click to detach';
    }
    if (!show) { c.restore(); return; }
    function strip(text,y,tone,bold) {
      c.textAlign='center';
      c.textBaseline='middle';
      c.font=(bold?'600 13px':'500 12px')+' system-ui,sans-serif';
      const width = Math.min(w-22, Math.ceil(c.measureText(text).width)+34);
      c.fillStyle='#08141dee';
      c.strokeStyle=tone+'42';
      c.lineWidth=1;
      c.beginPath(); c.roundRect((w-width)/2,y-15,width,30,14); c.fill(); c.stroke();
      c.fillStyle=tone;
      c.fillText(text,w/2,y+.5,width-26);
    }
    if (timers.blast && !g && !keys.has('f')) hint = 'Blast recovering   ·   '+timers.blast.toFixed(1)+'s';
    strip(hint,DB.value('view.labels') || w<750 ? 75 : 33,color,true);
    const basic = 'A D  Move     Space  Jump     E  Use     Q  Swap '+action+'     S  Slap / slam';
    const more = 'Right mouse / F  Drag for pulses, hold for beam     X  Blast     V  Hide';
    const bottom = DB.value('view.labels') || w < 660 ? h-86 : h-31;
    if (w > 1010) strip(basic+'     '+more,bottom,'#deeee8',false);
    else {
      strip(basic,bottom-35,'#deeee8',false);
      strip(more,bottom,gold,false);
    }
    c.restore();
  }
  return {draw};
})();
