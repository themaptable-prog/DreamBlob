'use strict';

DB.guide = (() => {
  const gold = '#ffe197', mint = '#9df5cd', blue = '#95d9ff', coral = '#ff987d';
  function draw(c,w,h) {
    if (DB.editor.active || DB.app.devOpen) return;
    const input = DB.input, b = input.zones().blob;
    const {charge, exhausted, timers, last, recovery} = DB.combat.meter();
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
    if (charge < 100) meter(h-55,charge/100,exhausted ? coral : gold);
    if (timers.blast) meter(h-62,1-timers.blast/recovery.blast,'#ffb348');
    if (timers.focus) meter(h-69,1-timers.focus/recovery.focus,'#ffefbd');
    if (last && timers[last]) meter(h-48,1-timers[last]/recovery[last],coral);
    if (!show) { c.restore(); return; }
    const g = light || input.gesture;
    const held = DB.carry.held();
    const action = held ? 'throw' : input.skill;
    const tether = input.tetherMode, skill = input.lightMode;
    const active = zone === 'blob' || zone === 'tether';
    const color = light || keys.has('f') ? gold : zone === 'tether' ? blue : mint;
    const squeeze = DB.expedition.squeezed;
    const anchor = (x,y,r,col,alpha) => {
      arc(x,y,r,'#071824',alpha*.72,false,1,3);
      arc(x,y,r,col,alpha);
    };
    if (!squeeze && zone !== 'release' && !light && !keys.has('f')) {
      anchor(b.x,b.y,b.r,mint,zone==='blob' ? 1 : .46);
      if (DB.enabled('tether') && !g) arc(b.x,b.y,b.r+limits.band,blue,zone==='tether' ? 1 : .57,true);
    }
    let hint = 'Drag the inner ring to '+action+'   ·   Outer band to '+tether+'   ·   Drag elsewhere to walk';
    if (zone==='release') hint = 'Click to detach   ·   W / S   Adjust rope';
    else if (squeeze) hint = 'A / D   Squeeze through or retreat';
    else if (light || keys.has('f')) {
      const beam = DB.expedition.state.beam;
      const stage = beam ? (beam.charge < 1 ? '  '+Math.round(beam.charge*100)+'%' : '  active') : '';
      const mode = exhausted ? 'Recovering' : (timers.focus || charge < 32) && skill==='focus' ? 'Cooling' : skill.toUpperCase()+stage;
      hint = mode+'   ·   '+Math.ceil(charge)+'% light';
      if (light) {
        const r = Math.hypot(light.x-light.sx,light.y-light.sy);
        arc(light.sx,light.sy,light.armed ? limits.lightReturn : drag,gold);
        arc(light.sx,light.sy,limits.lightArm,gold,.68,true);
        hint += light.returned ? '   ·   Release to cancel' : light.armed ? '   ·   Return to centre to switch' :
          r <= drag ? '   ·   Click for blast or drag to aim' : '   ·   Cross dotted line to arm switch';
      }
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
      if (!g.armed && !held) arc(b.x,b.y,b.r+limits.arm,color,.8,true);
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
    if (timers.blast && !g && !keys.has('f')) hint = 'Blast recovering   ·   '+timers.blast.toFixed(1)+'s     /     Light   '+Math.ceil(charge)+'%';
    strip(hint,DB.value('view.labels') || w<750 ? 75 : 33,color,true);
    const basic = 'A D  Move     Space  Jump     E  Use     Q  Swap '+action+'     S  Slap / slam';
    const more = 'Right drag / F  '+skill+'     R  Swap light     X  Blast     V  Hide';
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
