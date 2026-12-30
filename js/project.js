'use strict';

window.DB = (() => {
  const meta = Object.freeze({
    name: 'Dream Blob',
    version: self.DREAM_VERSION,
    format: 1,
    edition: 'standalone'
  });
  const clone = value => structuredClone(value);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const listeners = new Map();
  const events = {
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
      return () => listeners.get(name)?.delete(fn);
    },
    emit(name, value) {
      for (const fn of [...(listeners.get(name) || [])]) {
        try {
          fn(value);
        } catch (e) {
          DB.diagnostics?.error('event:' + name, e);
        }
      }
    }
  };
  function registry(kind) {
    const entries = new Map();
    return {
      get: id => entries.get(id),
      all: () => [...entries.values()],
      add(definition) {
        if (!definition.id || entries.has(definition.id)) throw Error('Duplicate or missing ' + kind + ' id: ' + definition.id);
        entries.set(definition.id, definition);
        events.emit(kind + ':changed', definition.id);
        return () => this.remove(definition.id);
      },
      remove(id) {
        const entry = entries.get(id);
        if (!entry) return;
        entry.dispose?.();
        entries.delete(id);
        events.emit(kind + ':changed', id);
      }
    };
  }
  const settings = registry('settings');
  function setting(def) {
    const item = {
      ...def,
      value: def.default
    };
    item.normalize = value => {
      if (def.type === 'boolean') {
        if (typeof value !== 'boolean') throw Error('Invalid switch ' + def.id);
        return value;
      }
      if (def.type === 'select') {
        if (!def.options.some(option => (option.value ?? option) === value)) throw Error('Invalid setting ' + def.id);
        return value;
      }
      if (typeof value !== 'number' || !Number.isFinite(value)) throw Error('Invalid number for ' + def.id);
      return clamp(value, def.min, def.max);
    };
    item.set = value => {
      const before = item.value;
      if (def.type === 'number' && typeof value === 'string' && value.trim()) value = Number(value);
      value = item.normalize(value);
      item.value = value;
      if (value !== before) {
        events.emit('setting:changed', {
          id: def.id,
          before,
          value
        });
        def.changed?.(value);
      }
    };
    DB.preferences?.register(item);
    settings.add(item);
    return item;
  }
  const enabled = id => settings.get('ability.' + id)?.value === true;
  const value = id => {
    const def = settings.get(id);
    if (!def) throw Error('Unknown setting ' + id);
    return def.value;
  };
  const filename = text => String(text).replace(/[^a-z0-9._-]/gi, '-').replace(/-+/g, '-');
  const download = (data, name) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json'
    }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename(name);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const readFile = () => new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', async () => {
      try {
        resolve(input.files[0] ? JSON.parse(await input.files[0].text()) : null);
      } catch (e) {
        DB.diagnostics?.error('file:import', e);
        DB.app?.toast('Could not read JSON file');
        resolve(null);
      }
    });
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
  return {
    meta,
    clone,
    clamp,
    events,
    registry,
    setting,
    settings,
    value,
    enabled,
    download,
    readFile,
    mechanics: registry('mechanics'),
    actions: registry('actions'),
    tools: registry('tools'),
    theme: {
      bg: '#0a0c14',
      ink: '#d6ddea',
      muted: '#687a94',
      mint: '#86f1cc',
      pink: '#f28fae',
      blue: '#85b8f6',
      gold: '#efca81'
    }
  };
})();
