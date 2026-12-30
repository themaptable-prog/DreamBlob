'use strict';

DB.atlas = (() => {
  const get = id => document.getElementById(id),
    dialog = get('atlas'),
    canvas = get('chart'),
    ctx = canvas.getContext('2d');
  function sync() {
    document.body.classList.toggle('labels', DB.value('view.labels'));
    get('map').hidden = DB.editor.active;
  }
  DB.events.on('editor:mode', sync);
  DB.events.on('setting:changed', sync);
  function draw(end) {
    const {
      save
    } = DB.expedition.state;
    const pos = r => [140 + r.col * 180, 103 + r.row * 136];
    const seen = r => save.seen.includes(r.id);
    const w = DB.wreck;
    ctx.clearRect(0, 0, 1000, 620);
    ctx.lineCap = 'round';
    for (const [a, b] of w.links) {
      const r = w.get(a),
        t = w.get(b);
      ctx.strokeStyle = seen(r) || seen(t) ? '#bcb28b' : '#364048';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(...pos(r));
      ctx.lineTo(...pos(t));
      ctx.stroke();
    }
    for (const r of w.rooms) {
      const [x, y] = pos(r),
        current = DB.world.definition.id === r.id;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = seen(r) ? ['#1c4944', '#654632', '#55344f', '#374355'][r.art] : '#111b29';
      ctx.strokeStyle = current ? '#b2ffe2' : seen(r) ? '#908774' : '#3a4754';
      ctx.lineWidth = current ? 5 : 2;
      ctx.beginPath();
      ctx.roundRect(-74, -51, 148, 102, [28, 8, 28, 8]);
      ctx.fill();
      ctx.stroke();
      if (seen(r)) {
        ctx.fillStyle = '#c4dfcb65';
        for (const s of r.items.filter(i => i.kind === 'surface' && !i.deck)) {
          const sx = (s.x - s.w / 2) * 125 / r.width - 62,
            sy = Math.max(-36, (s.y - s.h / 2) * 70 / r.floor - 35);
          ctx.fillRect(sx, sy, s.w * 125 / r.width, Math.max(3, s.h * 70 / r.floor));
        }
        for (const d of r.doors) {
          ctx.fillStyle = DB.expedition.unlocked(d) ? '#9ae1cd' : '#ff9952';
          ctx.beginPath();
          ctx.arc(d.x * 125 / r.width - 62, d.y * 70 / r.floor - 39, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const relic = r.life.find(a => a.key);
      if (relic && !relic.boss) {
        ctx.fillStyle = save.flags[relic.key] ? '#ffdf88' : '#1a1824';
        ctx.strokeStyle = '#ffcf74';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 20, .38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (current) {
        const p = DB.world.player;
        ctx.translate(p.x * 124 / r.width - 62, p.y * 64 / r.floor - 34);
        ctx.fillStyle = '#baffde';
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#102d31';
        for (const j of [-5, 3]) ctx.fillRect(j, -6, 3, 9);
      }
      ctx.restore();
    }
    if (end) {
      ctx.save();
      ctx.fillStyle = '#071323cd';
      ctx.fillRect(0, 0, 1000, 620);
      ctx.translate(500, 310);
      for (let k = 0; k < 12; k++) {
        ctx.rotate(Math.PI / 6);
        ctx.fillStyle = k % 2 ? '#e7b275' : '#a4ecd7';
        ctx.beginPath();
        ctx.ellipse(0, -96, 17, 72, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#fff4bc';
      ctx.beginPath();
      ctx.arc(500, 310, 46, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function open(end = false) {
    DB.input.cancel();
    DB.app.setPause('atlas', true);
    canvas.hidden = !DB.expedition.active();
    if (!canvas.hidden) draw(end);
    dialog.showModal();
  }
  function close() {
    dialog.close();
    DB.app.setPause('atlas', false);
    if (DB.app.paused) DB.app.togglePause();
    DB.input.cancel();
  }
  dialog.addEventListener('cancel', e => {
    e.preventDefault();
    close();
  });
  get('map').onclick = () => toggle();
  get('resume').onclick = close;
  get('guide').onclick = () => {
    close();
    DB.app.help();
  };
  get('retry').onclick = () => {
    DB.world.respawn();
    close();
  };
  function toggle() {
    if (dialog.open) close();else if (DB.app.paused) DB.app.togglePause();else open();
  }
  return {
    toggle,
    open,
    sync
  };
})();
if (location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(e => DB.diagnostics.record('offline:unavailable', { message: String(e) }));
}
