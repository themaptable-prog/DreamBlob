'use strict';

DB.devMenu = (() => {
  const root = document.getElementById('dev-content'),
    refreshers = [];
  let openGroups = new Set(['Session', 'Abilities']);
  const notes = {
    Session: 'Changes here pause play. The editor works with the designed level; session files store the current run.',
    Abilities: 'Each mechanic registers its switch and control help here. Disabling an active mechanic releases its movement ownership.',
    Movement: 'Off-blob drag steers. Wall and ceiling crawl follow the local surface direction.',
    Gestures: 'Distances are screen pixels. Flick and hold thresholds can be tuned independently.',
    Editor: 'Select, move, resize and rotate. Polygon vertices are draggable. Undo keeps complete authored snapshots.',
    Diagnostics: 'A bounded trace records inputs, transitions and editor changes. Reports include version, settings, authored level and runtime state.'
  };
  function button(label, action) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => {
      try {
        Promise.resolve(action()).catch(e => DB.diagnostics.error('dev:action', e));
      } catch (e) {
        DB.diagnostics.error('dev:action', e);
      }
    };
    return b;
  }
  function section(group) {
    const details = document.createElement('details');
    details.open = openGroups.has(group);
    details.dataset.group = group;
    const title = document.createElement('summary');
    title.textContent = group;
    details.append(title);
    const body = document.createElement('div');
    body.className = 'group-body';
    details.append(body);
    if (notes[group]) {
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = notes[group];
      body.append(note);
    }
    details.addEventListener('toggle', () => {
      if (details.open) openGroups.add(group);else openGroups.delete(group);
    });
    root.append(details);
    return body;
  }
  function control(setting, body) {
    const wrap = document.createElement('div');
    wrap.className = 'control';
    const top = document.createElement('div');
    top.className = setting.type === 'number' ? 'control-top' : 'control-row';
    const label = document.createElement('label');
    label.textContent = setting.label;
    const id = 'dev-' + setting.id.replaceAll('.', '-');
    label.htmlFor = id;
    const input = document.createElement(setting.type === 'select' ? 'select' : 'input');
    input.id = id;
    if (setting.type === 'boolean') input.type = 'checkbox';else if (setting.type === 'number') {
      input.type = 'range';
      input.min = setting.min;
      input.max = setting.max;
      input.step = setting.step || 1;
    } else for (const option of setting.options) {
      const o = document.createElement('option');
      o.value = option.value ?? option;
      o.textContent = option.label ?? option;
      input.append(o);
    }
    const value = document.createElement('output');
    value.htmlFor = id;
    const sync = () => {
      if (setting.type === 'boolean') input.checked = setting.value;else input.value = setting.value;
      value.textContent = typeof setting.value === 'number' ? Number(setting.value.toFixed(2)) : setting.value;
    };
    sync();
    refreshers.push(sync);
    input.addEventListener(setting.type === 'number' ? 'input' : 'change', () => {
      setting.set(setting.type === 'boolean' ? input.checked : input.value);
      sync();
    });
    top.append(label);
    if (setting.type === 'number') {
      top.append(value);
      wrap.append(top, input);
    } else {
      top.append(input);
      wrap.append(top);
    }
    const mechanic = setting.id.startsWith('ability.') && DB.mechanics.get(setting.id.slice(8));
    if (mechanic?.help) {
      const desc = document.createElement('small');
      desc.textContent = mechanic.help;
      wrap.append(desc);
    }
    body.append(wrap);
  }
  function build() {
    if (root.children.length) {
      openGroups = new Set([...root.querySelectorAll('details[open]')].map(d => d.dataset.group));
    }
    const scroll = root.scrollTop;
    root.replaceChildren();
    refreshers.length = 0;
    const groups = [...new Set(['Session', 'Abilities', ...DB.settings.all().map(s => s.group), ...DB.actions.all().map(a => a.group)])];
    for (const group of groups) {
      const settings = DB.settings.all().filter(s => s.group === group),
        actions = DB.actions.all().filter(a => a.group === group);
      if (!settings.length && !actions.length && group !== 'Session') continue;
      const body = section(group);
      if (group === 'Session') {
        const level = document.createElement('select');
        for (const def of DB.levels.builtins) {
          const o = document.createElement('option');
          o.value = def.id;
          o.textContent = def.name;
          level.append(o);
        }
        if (!DB.levels.builtins.some(l => l.id === DB.world.definition.id)) {
          const o = document.createElement('option');
          o.value = DB.world.definition.id;
          o.textContent = DB.world.definition.name;
          level.append(o);
        }
        level.value = DB.world.definition.id;
        level.onchange = () => {
          const def = DB.levels.builtins.find(l => l.id === level.value);
          if (def) {
            if (DB.editor.active) DB.editor.toggle();
            DB.world.load(def);
            build();
          }
        };
        const row = document.createElement('div');
        row.className = 'control control-row';
        const label = document.createElement('label');
        label.textContent = 'Current level';
        row.append(label, level);
        body.append(row);
      }
      for (const s of settings) control(s, body);
      for (const action of actions) {
        const wrap = document.createElement('div');
        wrap.className = 'control';
        const b = button(typeof action.label === 'function' ? action.label() : action.label, action.run);
        wrap.append(b);
        body.append(wrap);
      }
    }
    root.scrollTop = scroll;
    refresh();
  }
  function refresh() {
    for (const fn of refreshers) fn();
    document.querySelectorAll('[data-version]').forEach(e => e.textContent = 'v' + DB.meta.version);
    document.getElementById('dev-footer').textContent = DB.mechanics.all().length + ' mechanics · ' + DB.world.tick + ' ticks · ' + DB.diagnostics.count + ' issues · ' + (DB.preferences.available ? 'settings saved' : 'storage unavailable: export settings');
  }
  let pending = false;
  for (const event of ['settings:changed', 'actions:changed', 'mechanics:changed', 'world:loaded', 'editor:mode']) DB.events.on(event, () => {
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      if (DB.world.definition) build();
    });
  });
  document.getElementById('dev-close').onclick = () => DB.app.closeDev();
  document.getElementById('dev-shade').onclick = () => DB.app.closeDev();
  document.getElementById('dev-refresh').onclick = refresh;
  document.getElementById('dev-help').onclick = () => DB.app.help();
  const strip = document.getElementById('scroll-strip');
  let y = null;
  strip.addEventListener('pointerdown', e => {
    y = e.clientY;
    strip.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', e => {
    if (y != null) {
      root.scrollTop += (y - e.clientY) * 2;
      y = e.clientY;
    }
  });
  strip.addEventListener('pointerup', () => y = null);
  strip.addEventListener('pointercancel', () => y = null);
  return {
    build,
    refresh
  };
})();
