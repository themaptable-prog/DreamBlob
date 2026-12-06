'use strict';

DB.preferences = (() => {
  const key = 'dream-blob.preferences';
  let values = {},
    available = true,
    applying = false;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved?.schema === 1 && saved.values && typeof saved.values === 'object' && !Array.isArray(saved.values)) values = saved.values;
  } catch (_) {
    available = false;
  }
  function flush() {
    try {
      localStorage.setItem(key, JSON.stringify({
        schema: 1,
        values,
        updatedAt: new Date().toISOString()
      }));
      available = true;
    } catch (_) {
      available = false;
    }
  }
  function register(item) {
    if (Object.hasOwn(values, item.id)) {
      try {
        item.value = item.normalize(values[item.id]);
      } catch (_) {
        item.value = item.default;
      }
    }
    values[item.id] = item.value;
  }
  DB.events.on('setting:changed', change => {
    values[change.id] = change.value;
    if (!applying) flush();
  });
  addEventListener('pagehide', flush);
  addEventListener('storage', event => {
    if (event.key !== key || !event.newValue) return;
    try {
      const saved = JSON.parse(event.newValue);
      if (saved.schema !== 1 || !saved.values || typeof saved.values !== 'object') return;
      applying = true;
      values = saved.values;
      for (const item of DB.settings.all()) {
        if (!Object.hasOwn(values, item.id)) continue;
        try {
          item.set(values[item.id]);
        } catch (_) {/* A removed or incompatible option keeps its current value. */}
      }
      DB.devMenu?.refresh();
    } catch (_) {/* Ignore invalid data from another page. */} finally {
      applying = false;
    }
  });
  function reset() {
    applying = true;
    values = {};
    try {
      for (const item of DB.settings.all()) item.set(item.default);
    } finally {
      applying = false;
    }
    for (const item of DB.settings.all()) values[item.id] = item.value;
    flush();
  }
  return {
    register,
    flush,
    reset,
    get available() {
      return available;
    }
  };
})();
