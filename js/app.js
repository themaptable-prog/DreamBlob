'use strict';

DB.app = (() => {
  const pauses = new Set();
  let devOpen = false,
    accumulator = 0,
    last = performance.now(),
    toastTimer,
    frameCount = 0;
  const step = 1 / 120;
  function setPause(reason, on) {
    if (on) pauses.add(reason);else pauses.delete(reason);
    accumulator = 0;
    last = performance.now();
    document.body.classList.toggle('interrupted', pauses.has('focus') || pauses.has('hidden'));
    document.getElementById('pause').textContent = pauses.size ? '▶' : 'Ⅱ';
  }
  function togglePause() {
    DB.input.cancel();
    if (pauses.has('error')) {
      DB.app.toast('Resolve or clear the error in Diagnostics');
      return;
    }
    if (pauses.has('manual') || pauses.has('focus') || pauses.has('hidden')) {
      pauses.delete('manual');
      pauses.delete('focus');
      pauses.delete('hidden');
      setPause('manual', false);
    } else setPause('manual', true);
  }
  function openDev() {
    DB.input.cancel();
    devOpen = true;
    setPause('dev', true);
    document.getElementById('dev').hidden = false;
    document.getElementById('dev-shade').hidden = false;
    DB.devMenu.build();
    DB.diagnostics.record('mode:dev', {
      open: true
    });
  }
  function closeDev() {
    DB.input.cancel();
    devOpen = false;
    document.getElementById('dev').hidden = true;
    document.getElementById('dev-shade').hidden = true;
    setPause('dev', false);
    DB.diagnostics.record('mode:dev', {
      open: false
    });
  }
  function toast(text) {
    const e = document.getElementById('toast');
    e.textContent = String(text);
    e.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => e.classList.remove('visible'), 1700);
  }
  function modal(title, render) {
    DB.input.cancel();
    setPause('modal', true);
    const dialog = document.getElementById('modal');
    document.getElementById('modal-title').textContent = title;
    const body = document.getElementById('modal-body');
    body.replaceChildren();
    render(body);
    if (!dialog.open) dialog.showModal();
  }
  const dialog = document.getElementById('modal');
  dialog.addEventListener('close', () => {
    DB.input.cancel();
    setPause('modal', false);
  });
  document.getElementById('modal-close').onclick = () => dialog.close();
  function help() {
    modal('Controls', body => {
      const intro = document.createElement('p');
      intro.textContent = 'Drag empty space to walk. Flick up to jump, sideways to burst, down to slap or slam. Tap the blob at arched doors, objects or machines. Walk into side exits. Use the folded map to see your route. Restore three petals by waking the seed keeper, lighting the lens and clearing the tainted guardian. Then descend from the three-petal gate.';
      body.append(intro);
      for (const m of DB.mechanics.all()) {
        const title = document.createElement('h3');
        title.textContent = m.label;
        const text = document.createElement('p');
        text.textContent = m.help || '';
        body.append(title, text);
      }
      const title = document.createElement('h3');
      title.textContent = 'Editor & keyboard';
      const text = document.createElement('p');
      text.textContent = 'Arrows or A/D move, Space jumps. E interacts, Q changes Launch/Spin. G grapples, T uses rope. Right mouse or F fires light. Drag immediately for pulses, or hold still for 315 ms to start the five-second beam. X blasts. H hovers. Shift bursts, S slaps or slams, B boosts. M opens the map. V toggles desktop guides. Gold tracks the beam, coral tracks physical recovery. Double-tap or swipe inward twice from the upper right for the workshop. Editor: pan, pinch or wheel to zoom, Delete to remove, Ctrl/Cmd+Z to undo.';
      body.append(title, text);
    });
  }
  function exportSession() {
    DB.expedition.remember();
    DB.download(DB.world.envelope('session', {
      level: DB.world.authored(),
      expedition: DB.expedition.active() ? DB.expedition.state.save : undefined,
      runtime: DB.world.snapshot(),
      settings: Object.fromEntries(DB.settings.all().map(s => [s.id, s.value]))
    }), 'Dream-Blob-session-v' + DB.meta.version + '.json');
    toast('Session exported');
  }
  async function importSession() {
    const data = await DB.readFile();
    if (!data) return;
    try {
      if (!['dreamblob-session', 'dreamblob-bug'].includes(data.type) || (data.schemaVersion ?? data.format) !== DB.meta.format) throw Error('Unsupported session or report');
      const level = data.level || data.authoredLevel;
      DB.world.validate(level);
      if (DB.editor.active) DB.editor.toggle();
      if (data.expedition && data.type === 'dreamblob-session' && level.stage === 'drift') DB.expedition.loadProgress(data.expedition);
      DB.world.load(level);
      for (const [id, value] of Object.entries(data.settings || {})) {
        const s = DB.settings.get(id);
        if (s) s.set(value);
      }
      if (data.runtime) DB.world.restore(data.runtime);
      DB.render.updateCamera();
      DB.devMenu.build();
      toast(data.type === 'dreamblob-bug' ? 'Report scene loaded; gestures and active abilities reset' : 'Session loaded; active abilities reset');
      DB.diagnostics.record('session:import', {
        type: data.type,
        sourceVersion: data.projectVersion || data.project?.version
      });
    } catch (e) {
      DB.diagnostics.error('session:import', e);
    }
  }
  async function importSettings() {
    const data = await DB.readFile();
    if (!data) return;
    try {
      if (data.type !== 'dreamblob-settings' || data.schemaVersion !== DB.meta.format || !data.settings) throw Error('Unsupported settings file');
      for (const [id, value] of Object.entries(data.settings)) {
        DB.settings.get(id)?.set(value);
      }
      DB.devMenu.refresh();
      toast('Settings imported');
    } catch (e) {
      DB.diagnostics.error('settings:import', e);
    }
  }
  const actions = [{
    id: 'playground',
    group: 'Session',
    label: 'Developer playground',
    run() {
      DB.expedition.remember();
      DB.course.start(DB.levels.sandbox);
    }
  }, {
    id: 'stage',
    group: 'Session',
    label: 'Resume the wreck',
    run() {
      if (DB.editor.active) DB.editor.toggle();
      closeDev();
      DB.expedition.start();
    }
  }, {
    id: 'fresh-wreck',
    group: 'Session',
    label: 'Restart the wreck from the beginning',
    run() {
      if (confirm('Clear this stage’s progress?')) {
        if (DB.editor.active) DB.editor.toggle();
        closeDev();
        DB.expedition.fresh();
      }
    }
  }, {
    id: 'edit',
    group: 'Session',
    label: () => DB.editor.active ? 'Return to play' : 'Open level editor',
    run() {
      closeDev();
      DB.editor.toggle();
    }
  }, {
    id: 'reset',
    group: 'Session',
    label: 'Restart level fresh',
    run() {
      if (DB.editor.active) DB.editor.toggle();
      DB.world.load(DB.world.definition);
      toast('Level restarted');
    }
  }, {
    id: 'new',
    group: 'Editor',
    label: 'Create new level',
    run() {
      closeDev();
      DB.editor.newLevel();
    }
  }, {
    id: 'export-level',
    group: 'Editor',
    label: 'Export authored level',
    run: () => DB.editor.levelExport()
  }, {
    id: 'import-level',
    group: 'Editor',
    label: 'Import level file',
    run() {
      closeDev();
      if (!DB.editor.active) DB.editor.toggle();
      return DB.editor.levelImport();
    }
  }, {
    id: 'save-session',
    group: 'Session',
    label: 'Export session file',
    run: exportSession
  }, {
    id: 'load-session',
    group: 'Session',
    label: 'Load session or bug report',
    run: importSession
  }, {
    id: 'export-settings',
    group: 'Settings files',
    label: 'Export settings',
    run() {
      DB.download(DB.world.envelope('settings', {
        settings: Object.fromEntries(DB.settings.all().map(s => [s.id, s.value]))
      }), 'Dream-Blob-settings-v' + DB.meta.version + '.json');
    }
  }, {
    id: 'import-settings',
    group: 'Settings files',
    label: 'Import settings',
    run: importSettings
  }, {
    id: 'reset-settings',
    group: 'Settings files',
    label: 'Restore default settings',
    run() {
      DB.preferences.reset();
      DB.devMenu.refresh();
      toast('Defaults restored');
    }
  }, {
    id: 'report',
    group: 'Diagnostics',
    label: 'Export bug report',
    run: () => DB.diagnostics.report()
  }, {
    id: 'recent',
    group: 'Diagnostics',
    label: 'View current diagnostics',
    run() {
      modal('Diagnostics', body => {
        const pre = document.createElement('pre');
        pre.style.cssText = 'white-space:pre-wrap;word-break:break-word;font-size:10px';
        const state = DB.diagnostics.snapshot();
        pre.textContent = JSON.stringify({
          version: DB.meta.version,
          mode: state.mode,
          issues: state.issues,
          recent: state.trace.slice(-35)
        }, null, 2);
        body.append(pre);
      });
    }
  }, {
    id: 'clear-error',
    group: 'Diagnostics',
    label: 'Clear error pause',
    run() {
      DB.diagnostics.clear();
      DB.world.respawn();
      toast('Errors cleared · blob reset');
    }
  }, {
    id: 'help',
    group: 'Session',
    label: 'Controls',
    run: help
  }, {
    id: 'fullscreen',
    group: 'View',
    label: 'Enter fullscreen',
    async run() {
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen();else await document.exitFullscreen();
      } catch (e) {
        toast('Fullscreen unavailable here');
      }
    }
  }];
  actions.forEach(action => DB.actions.add(action));
  document.getElementById('pause').onclick = togglePause;
  document.getElementById('restart').onclick = () => {
    DB.world.respawn();
    pauses.delete('error');
    setPause('manual', false);
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      setPause('hidden', false);
      if (document.hasFocus()) setPause('focus', false);
    } else {
      DB.expedition.remember();
      DB.input.cancel();
      setPause('hidden', true);
    }
  });
  addEventListener('focus', () => setPause('focus', false));
  const api = {
    get paused() {
      return pauses.size > 0;
    },
    get devOpen() {
      return devOpen;
    },
    mode: () => ({
      editor: DB.editor.active,
      devOpen,
      paused: [...pauses]
    }),
    setPause,
    togglePause,
    openDev,
    closeDev,
    toast,
    modal,
    help
  };
  function loop(now) {
    const elapsed = Math.min((now - last) / 1000, 0.08);
    last = now;
    try {
      if (!pauses.size) {
        accumulator += elapsed;
        let count = 0;
        while (accumulator >= step && count++ < 8) {
          DB.world.step(step);
          DB.course.update(step);
          accumulator -= step;
          if (pauses.size) {
            accumulator = 0;
            break;
          }
        }
        if (count >= 8) accumulator = 0;
      } else accumulator = 0;
      if (!pauses.has('error') && !pauses.has('context')) DB.render.draw(now);
      if (frameCount++ % 30 === 0 && devOpen) DB.devMenu.refresh();
    } catch (e) {
      DB.diagnostics.error('frame', e);
    }
    requestAnimationFrame(loop);
  }
  queueMicrotask(() => {
    document.title = DB.meta.name + ' v' + DB.meta.version;
    document.getElementById('version').textContent = 'v' + DB.meta.version;
    document.querySelectorAll('[data-version]').forEach(e => e.textContent = 'v' + DB.meta.version);
    if (DB.value('session.playground')) DB.world.load(DB.levels.sandbox);else DB.expedition.start();
    DB.atlas.sync();
    DB.render.updateCamera();
    DB.devMenu.build();
    DB.events.on('world:loaded', () => {
      document.getElementById('level-label').textContent = DB.world.definition.name;
    });
    document.getElementById('level-label').textContent = DB.world.definition.name;
    if (DB_BOOT_ERRORS.length) {
      for (const message of DB_BOOT_ERRORS) DB.diagnostics.error('boot', message);
    } else toast('Ten enclosed grounds · follow the flags to the far gate');
    requestAnimationFrame(loop);
  });
  return api;
})();
