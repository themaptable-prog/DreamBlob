'use strict';

DB.course = (() => {
  let pending = null;
  const completed = new Set();
  const index = () => DB.levels.campaign.findIndex(level => level.id === DB.world.definition?.id);
  function start(level) {
    if (!level) return;
    if (DB.editor.active) DB.editor.toggle();
    DB.app.closeDev();
    const dialog = document.getElementById('modal');
    if (dialog.open) dialog.close();
    DB.world.load(level);
    DB.app.setPause('manual', false);
    DB.render.updateCamera();
  }
  function button(body, title, run, primary = false) {
    const item = document.createElement('button');
    item.textContent = title;
    item.className = 'level-choice' + (primary ? ' primary' : '');
    item.onclick = run;
    body.append(item);
  }
  function choose() {
    DB.app.modal('Ten larger dreams', body => {
      const intro = document.createElement('p');
      intro.textContent = 'Ten enclosed grounds with six districts or tiers each. Follow the checkpoint flags to the far gate; the next level opens automatically.';
      body.append(intro);
      for (const level of DB.levels.campaign) {
        button(body, (completed.has(level.id) ? '✓ ' : '') + level.name + ' · ' + level.direction + ' · ' + level.difficulty, () => start(level), level.id === DB.world.definition.id);
      }
      button(body, 'Open sandbox · The open dream', () => start(DB.levels.sandbox));
    });
  }
  function refresh() {
    const level = DB.world.definition;
    const hint = document.getElementById('level-hint');
    const n = index();
    hint.hidden = DB.editor.active || n < 0;
    hint.textContent = n < 0 ? '' : n + 1 + ' / ' + DB.levels.campaign.length + ' · ' + level.direction + '\n' + level.hint;
  }
  DB.events.on('world:loaded', () => {
    pending = null;
    refresh();
  });
  DB.events.on('editor:mode', () => {
    pending = null;
    refresh();
  });
  DB.events.on('player:respawn', () => {
    pending = null;
  });
  DB.events.on('level:complete', event => {
    const n = index();
    if (n < 0 || DB.editor.active || event?.id !== DB.world.definition.id || pending) return;
    completed.add(event.id);
    pending = {
      id: event.id,
      next: n + 1,
      remaining: 1.15
    };
    DB.app.toast(n + 1 < DB.levels.campaign.length ? 'Dream complete · next stop: ' + DB.levels.campaign[n + 1].name : 'All ten dreams complete!');
    DB.diagnostics.record('course:complete', {
      id: event.id,
      number: n + 1
    });
  });
  function update(dt) {
    if (!pending) return;
    if (DB.editor.active || pending.id !== DB.world.definition.id) {
      pending = null;
      return;
    }
    pending.remaining -= dt;
    if (pending.remaining > 0) return;
    const next = pending.next;
    pending = null;
    if (next < DB.levels.campaign.length) {
      start(DB.levels.campaign[next]);
    } else {
      DB.app.modal('Ten dreams, one happy blob', body => {
        const message = document.createElement('p');
        message.textContent = 'You reached the final gate. Replay a favourite, start the journey again, or stretch out in the big sandbox.';
        body.append(message);
        button(body, 'Replay the journey', () => start(DB.levels.campaign[0]), true);
        button(body, 'Choose a level', choose);
        button(body, 'Explore the sandbox', () => start(DB.levels.sandbox));
      });
    }
  }
  DB.actions.add({
    id: 'choose-level',
    group: 'Session',
    label: 'Choose a dream / sandbox',
    run() {
      DB.app.closeDev();
      choose();
    }
  });
  document.getElementById('levels').onclick = choose;
  return {
    start,
    choose,
    update,
    refresh
  };
})();
