'use strict';

DB.diagnostics = (() => {
  const ring = [],
    issues = [];
  let sequence = 0,
    reported = false;
  function record(type, data = {}) {
    ring.push({
      seq: ++sequence,
      tick: DB.world?.tick || 0,
      time: Math.round(performance.now()),
      type,
      data: DB.clone(data)
    });
    if (ring.length > 600) ring.shift();
  }
  function error(where, error) {
    const issue = {
      where,
      message: String(error?.message || error),
      stack: error?.stack || '',
      version: DB.meta.version,
      tick: DB.world?.tick || 0
    };
    issues.push(issue);
    if (issues.length > 60) issues.shift();
    record('error', issue);
    DB.app?.setPause('error', true);
    DB.app?.toast('Paused: ' + issue.message);
    const banner = document.getElementById('boot-error');
    if (banner) {
      banner.hidden = false;
      banner.textContent = issue.message + '\n';
      const retry = document.createElement('button');
      retry.textContent = 'Restart room';
      retry.onclick = () => {
        DB.input.cancel();
        DB.world.respawn();
        DB.render.resize();
        reported = false;
        banner.hidden = true;
        DB.app.setPause('error', false);
      };
      const save = document.createElement('button');
      save.textContent = 'Export bug report';
      save.onclick = report;
      banner.append(retry, save);
    }
    DB.events.emit('diagnostics:changed');
  }
  function snapshot() {
    return {
      format: DB.meta.format,
      type: 'dreamblob-bug',
      project: DB.meta,
      created: new Date().toISOString(),
      environment: {
        userAgent: navigator.userAgent,
        screen: {
          w: innerWidth,
          h: innerHeight,
          dpr: devicePixelRatio
        },
        protocol: location.protocol
      },
      mode: DB.app?.mode(),
      combat: DB.combat?.meter(),
      settings: Object.fromEntries(DB.settings.all().map(s => [s.id, s.value])),
      activeMechanics: DB.mechanics.all().map(m => m.id),
      editor: DB.editor?.state(),
      authoredLevel: DB.clone(DB.world?.definition || null),
      runtime: DB.world?.snapshot(),
      expedition: DB.expedition?.active() ? DB.clone(DB.expedition.state) : undefined,
      issues: DB.clone(issues),
      trace: DB.clone(ring)
    };
  }
  function report() {
    DB.app.modal('Bug report', body => {
      const note = document.createElement('p');
      note.textContent = 'Describe what happened and what you expected. The report includes this level, settings, game state and recent actions.';
      const input = document.createElement('textarea');
      input.rows = 5;
      input.placeholder = 'What happened? How can it be repeated?';
      const button = document.createElement('button');
      button.textContent = 'Download report';
      button.className = 'primary';
      button.onclick = () => {
        const data = snapshot();
        data.description = input.value;
        DB.download(data, 'Dream-Blob-bug-v' + DB.meta.version + '.json');
      };
      body.append(note, input, button);
    });
  }
  addEventListener('error', e => {
    if (DB.app) error('window', e.error || e.message || 'Resource load failure');
  });
  addEventListener('unhandledrejection', e => error('promise', e.reason));
  DB.events.on('setting:changed', data => record('setting', data));
  for (const group of ['mechanics', 'settings', 'tools', 'actions']) DB.events.on(group + ':changed', id => record(group + ':changed', {
    id
  }));
  return {
    record,
    error,
    report,
    snapshot,
    issues,
    get count() {
      return issues.length;
    },
    clear() {
      issues.length = 0;
      reported = false;
      const banner = document.getElementById('boot-error');
      banner.hidden = true;
      DB.app.setPause('error', false);
      DB.events.emit('diagnostics:changed');
    },
    guard() {
      const p = DB.world.player;
      if (![p.x, p.y, p.vx, p.vy].every(Number.isFinite) && !reported) {
        reported = true;
        error('physics', Error('Non-finite player state'));
      }
    }
  };
})();
