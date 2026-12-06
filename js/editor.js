'use strict';

DB.editor = (() => {
  const G = DB.geometry;
  let active = false,
    selected = null,
    vertex = -1,
    edge = -1,
    drag = null,
    pinch = null,
    history = [],
    future = [],
    serial = 0,
    folded = false;
  const camera = {
    x: 0,
    y: 0,
    scale: 0.7
  };
  const selection = () => DB.world.definition.items.find(i => i.id === selected);
  const snap = v => {
    const size = DB.value('editor.grid');
    return size ? Math.round(v / size) * size : v;
  };
  function checkpoint() {
    history.push({
      level: DB.world.authored(),
      player: {
        x: DB.world.player.x,
        y: DB.world.player.y
      }
    });
    if (history.length > 80) history.shift();
    future = [];
  }
  function changed() {
    DB.world.syncEdit();
    DB.events.emit('editor:changed');
  }
  function toggle() {
    DB.input.cancel();
    active = !active;
    DB.app.setPause('editor', active);
    if (active) {
      camera.x = DB.render.camera.x;
      camera.y = DB.render.camera.y;
      camera.scale = DB.render.camera.scale;
      DB.mechanicsController.end('editor');
      DB.world.syncEdit();
      history = [];
      future = [];
    } else {
      DB.world.load(DB.world.definition, {
        keepPlayer: true
      });
      selected = null;
      vertex = -1;
    }
    document.getElementById('editor-bar').hidden = !active;
    document.getElementById('playbar').hidden = active;
    refresh();
    DB.events.emit('editor:mode', active);
    DB.app.toast(active ? 'Editor · drag empty space to pan' : 'Play');
  }
  function point(e) {
    return DB.render.toWorld({
      x: e.clientX,
      y: e.clientY
    });
  }
  function handles(item) {
    return G.editVertices(item);
  }
  function curveHandles(item) {
    if (!item.points) return [];
    return item.points.map((a, index) => {
      const b = item.points[(index + 1) % item.points.length],
        control = item.edges?.[index];
      return {
        index,
        point: G.worldPoint(item, control ? {
          x: control.cx,
          y: control.cy
        } : {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2
        })
      };
    });
  }
  function down(e, pointers) {
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        mid: {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2
        }
      };
      if (drag?.before) {
        changed();
      }
      drag = null;
      return;
    }
    const w = point(e),
      item = selection(),
      r = 13 / camera.scale;
    vertex = -1;
    if (item) {
      const pts = handles(item);
      const vi = pts.findIndex(v => Math.hypot(w.x - v.x, w.y - v.y) < r);
      const rot = rotationHandle(item);
      if (vi >= 0) {
        checkpoint();
        vertex = item.points ? vi : -1;
        drag = {
          type: item.points ? 'vertex' : 'resize',
          index: vi,
          id: e.pointerId,
          before: DB.clone(item),
          start: w
        };
        return;
      }
      const curve = curveHandles(item).find(handle => Math.hypot(w.x - handle.point.x, w.y - handle.point.y) < r);
      if (curve) {
        checkpoint();
        edge = curve.index;
        drag = {
          type: 'curve',
          index: edge,
          id: e.pointerId,
          before: DB.clone(item),
          start: w
        };
        refresh();
        return;
      }
      if (Math.hypot(w.x - rot.x, w.y - rot.y) < r) {
        checkpoint();
        drag = {
          type: 'rotate',
          id: e.pointerId,
          start: w,
          before: DB.clone(item)
        };
        return;
      }
    }
    const p = DB.world.player;
    if (Math.hypot(w.x - p.x, w.y - p.y) < p.r + 8 / camera.scale) {
      checkpoint();
      selected = '@player';
      drag = {
        type: 'player',
        id: e.pointerId,
        last: w
      };
      refresh();
      return;
    }
    const hit = [...DB.world.definition.items].reverse().find(i => G.inside(w, G.points(i)));
    selected = hit?.id || null;
    if (hit) {
      checkpoint();
      drag = {
        type: 'move',
        id: e.pointerId,
        start: w,
        before: DB.clone(hit)
      };
    } else drag = {
      type: 'pan',
      id: e.pointerId,
      last: {
        x: e.clientX,
        y: e.clientY
      }
    };
    refresh();
  }
  function move(e, pointers) {
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()],
        d = Math.hypot(a.x - b.x, a.y - b.y),
        mid = {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2
        };
      if (pinch) {
        const before = DB.render.toWorld(pinch.mid);
        camera.scale = DB.clamp(camera.scale * d / Math.max(1, pinch.distance), 0.15, 3);
        camera.x = before.x - (mid.x - innerWidth / 2) / camera.scale;
        camera.y = before.y - (mid.y - innerHeight / 2) / camera.scale;
        DB.render.updateCamera();
      }
      pinch = {
        distance: d,
        mid
      };
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const w = point(e),
      item = selection();
    if (drag.type === 'pan') {
      camera.x -= (e.clientX - drag.last.x) / camera.scale;
      camera.y -= (e.clientY - drag.last.y) / camera.scale;
      drag.last = {
        x: e.clientX,
        y: e.clientY
      };
      DB.render.updateCamera();
      return;
    }
    if (drag.type === 'player') {
      DB.world.player.x = snap(w.x);
      DB.world.player.y = snap(w.y);
      DB.world.player.vx = DB.world.player.vy = 0;
      return;
    }
    if (!item) return;
    if (drag.type === 'move') {
      item.x = snap(drag.before.x + w.x - drag.start.x);
      item.y = snap(drag.before.y + w.y - drag.start.y);
    }
    if (drag.type === 'rotate') item.rot = Math.round(Math.atan2(w.y - item.y, w.x - item.x) / (Math.PI / 180 * 5)) * (Math.PI / 180 * 5) + Math.PI / 2;
    if (drag.type === 'resize') {
      const local = G.localPoint(item, w);
      item.w = Math.max(8, Math.abs(snap(local.x)) * 2);
      item.h = Math.max(8, Math.abs(snap(local.y)) * 2);
    }
    if (drag.type === 'vertex') {
      const local = G.localPoint(item, w);
      item.points[drag.index] = {
        x: snap(local.x),
        y: snap(local.y)
      };
    }
    if (drag.type === 'curve') {
      const local = G.localPoint(item, w);
      item.edges ||= Array(item.points.length).fill(null);
      item.edges[drag.index] = {
        cx: snap(local.x),
        cy: snap(local.y)
      };
    }
    changed();
  }
  function up(e, pointers) {
    if (drag && drag.type !== 'pan') {
      try {
        DB.world.validate(DB.world.definition);
      } catch (error) {
        const before = history.pop();
        if (before) {
          DB.world.setDefinition(before.level);
          Object.assign(DB.world.player, before.player);
        }
        DB.app.toast('Edit reverted: polygon must keep a valid outline');
        DB.diagnostics.record('editor:refused', {
          message: error.message
        });
      }
    }
    if (drag && drag.type !== 'pan') DB.diagnostics.record('editor:edit', {
      id: selected,
      operation: drag.type
    });
    drag = null;
    pinch = null;
    if (pointers.size === 1) {
      const p = [...pointers.values()][0];
      drag = {
        type: 'pan',
        id: p.id,
        last: {
          x: p.x,
          y: p.y
        }
      };
    }
    refresh();
  }
  function cancelGesture() {
    drag = null;
    pinch = null;
  }
  function rotationHandle(item) {
    return G.worldPoint(item, {
      x: 0,
      y: -item.h / 2 - 28 / camera.scale
    });
  }
  function mutate(fn) {
    checkpoint();
    try {
      fn();
      DB.world.validate(DB.world.definition);
    } catch (error) {
      const previous = history.pop();
      DB.world.setDefinition(previous.level);
      DB.app.toast('Edit reverted: ' + error.message);
      refresh();
      return;
    }
    changed();
    refresh();
    DB.diagnostics.record('editor:command', {
      selection: selected
    });
  }
  function add(toolId) {
    const tool = DB.tools.get(toolId);
    if (!tool) return;
    mutate(() => {
      let id;
      do {
        id = toolId + '-' + ++serial;
      } while (DB.world.definition.items.some(i => i.id === id));
      const item = {
        id,
        x: snap(camera.x),
        y: snap(camera.y),
        rot: 0,
        ...DB.clone(tool.defaults)
      };
      DB.world.definition.items.push(item);
      selected = id;
      vertex = -1;
    });
  }
  function remove() {
    if (!selection()) return;
    mutate(() => {
      DB.world.definition.items = DB.world.definition.items.filter(i => i.id !== selected);
      selected = null;
      vertex = -1;
    });
  }
  function duplicate() {
    const item = selection();
    if (!item) return;
    mutate(() => {
      const copy = DB.clone(item);
      do {
        copy.id = item.kind + '-' + ++serial;
      } while (DB.world.definition.items.some(i => i.id === copy.id));
      copy.x += 30;
      copy.y += 30;
      DB.world.definition.items.push(copy);
      selected = copy.id;
    });
  }
  function undo(reverse = false) {
    const source = reverse ? future : history,
      target = reverse ? history : future;
    if (!source.length) return;
    target.push({
      level: DB.world.authored(),
      player: {
        x: DB.world.player.x,
        y: DB.world.player.y
      }
    });
    const state = source.pop();
    DB.world.setDefinition(state.level);
    Object.assign(DB.world.player, state.player);
    selected = null;
    vertex = -1;
    refresh();
  }
  function zoomAt(x, y, factor) {
    const before = DB.render.toWorld({
      x,
      y
    });
    camera.scale = DB.clamp(camera.scale * factor, 0.15, 3);
    camera.x = before.x - (x - innerWidth / 2) / camera.scale;
    camera.y = before.y - (y - innerHeight / 2) / camera.scale;
    DB.render.updateCamera();
  }
  function fit() {
    const d = DB.world.definition;
    camera.x = d.width / 2;
    camera.y = d.height / 2;
    camera.scale = Math.max(0.1, Math.min(innerWidth / (d.width + 100), innerHeight / (d.height + 100)));
    DB.render.updateCamera();
  }
  function levelExport() {
    DB.world.validate(DB.world.definition);
    DB.download(DB.world.envelope('level', {
      level: DB.world.authored()
    }), DB.world.definition.name + '-v' + DB.meta.version + '.json');
    DB.app.toast('Level exported');
  }
  async function levelImport() {
    const data = await DB.readFile();
    if (!data) return;
    try {
      if (data.type !== 'dreamblob-level' || data.schemaVersion !== DB.meta.format) throw Error('Unsupported level file');
      DB.world.validate(data.level);
      checkpoint();
      DB.world.setDefinition(data.level);
      selected = null;
      fit();
      refresh();
      DB.app.toast('Level imported');
    } catch (e) {
      DB.diagnostics.error('editor:import', e);
    }
  }
  function field(container, label, value, write, {
    type = 'number',
    min,
    max,
    step = 1,
    options
  } = {}) {
    const row = document.createElement('div');
    row.className = 'control control-row';
    const text = document.createElement('label');
    text.textContent = label;
    const input = document.createElement(options ? 'select' : 'input');
    if (options) for (const option of options) {
      const op = document.createElement('option');
      op.value = option;
      op.textContent = option;
      input.append(op);
    } else {
      input.type = type;
      input.step = step;
      if (min != null) input.min = min;
      if (max != null) input.max = max;
    }
    input.value = value;
    input.addEventListener('change', () => {
      let next = type === 'number' ? Number(input.value) : input.value;
      if (type === 'number') {
        if (!Number.isFinite(next)) {
          input.value = value;
          return;
        }
        next = DB.clamp(next, min ?? -100000, max ?? 100000);
      }
      mutate(() => write(next));
    });
    text.htmlFor = input.id = 'edit-field-' + container.children.length;
    row.append(text, input);
    container.append(row);
    return input;
  }
  function button(label, fn) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    return b;
  }
  function refresh() {
    const bar = document.getElementById('editor-bar');
    bar.replaceChildren();
    if (!active) {
      document.getElementById('inspector').hidden = true;
      return;
    }
    const chooser = document.createElement('select');
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '+ Add item';
    chooser.append(placeholder);
    for (const tool of DB.tools.all()) {
      const o = document.createElement('option');
      o.value = tool.id;
      o.textContent = tool.label;
      chooser.append(o);
    }
    chooser.onchange = () => {
      if (chooser.value) add(chooser.value);
    };
    const u = button('↶', () => undo()),
      r = button('↷', () => undo(true));
    u.disabled = !history.length;
    r.disabled = !future.length;
    bar.append(chooser, u, r, button('Duplicate', duplicate), button('Delete', remove), button('Fit', fit), button(folded ? 'Inspector' : 'Hide inspector', () => {
      folded = !folded;
      refresh();
    }), button('Export', levelExport), button('Play', toggle));
    bar.lastChild.className = 'primary';
    const panel = document.getElementById('inspector');
    panel.replaceChildren();
    panel.hidden = folded;
    const title = document.createElement('h3');
    title.textContent = selected === '@player' ? 'Blob position' : selection()?.id || 'Level';
    panel.append(title);
    if (selected === '@player') {
      field(panel, 'X', DB.world.player.x, v => DB.world.player.x = v);
      field(panel, 'Y', DB.world.player.y, v => DB.world.player.y = v);
      panel.append(button('Use as spawn', () => mutate(() => {
        DB.world.definition.spawn = {
          x: DB.world.player.x,
          y: DB.world.player.y
        };
      })));
      return;
    }
    const item = selection();
    if (item) {
      field(panel, 'X', item.x, v => item.x = v);
      field(panel, 'Y', item.y, v => item.y = v);
      field(panel, 'Width', item.w, v => {
        if (item.points) {
          const factor = v / item.w;
          item.points.forEach(p => p.x *= factor);
          item.edges?.forEach(e => {
            if (e) e.cx *= factor;
          });
        }
        item.w = v;
      }, {
        min: 8,
        max: 5000
      });
      field(panel, 'Height', item.h, v => {
        if (item.points) {
          const factor = v / item.h;
          item.points.forEach(p => p.y *= factor);
          item.edges?.forEach(e => {
            if (e) e.cy *= factor;
          });
        }
        item.h = v;
      }, {
        min: 8,
        max: 5000
      });
      field(panel, 'Rotation °', Math.round(item.rot * 180 / Math.PI), v => item.rot = v * Math.PI / 180, {
        min: -360,
        max: 360
      });
      if (item.kind === 'surface') {
        field(panel, 'Material', item.material || 'solid', v => item.material = v, {
          type: 'text',
          options: ['solid', 'ice', 'bounce', 'breakable', 'permeable', 'hazard', 'oneway']
        });
        field(panel, 'Grip', item.grip ?? 0.45, v => item.grip = v, {
          min: 0,
          max: 1,
          step: 0.05
        });
        field(panel, 'Strength', item.strength || 1, v => item.strength = v, {
          min: 1,
          max: 3
        });
        const tools = document.createElement('div');
        tools.className = 'control';
        tools.append(button(item.animation ? 'Remove animation' : 'Add animation', () => mutate(() => {
          if (item.animation) delete item.animation;else item.animation = {
            period: 6,
            phase: 0,
            translateX: 0,
            translateY: 0,
            rotate: 0,
            rotationSpeed: 0,
            resizeX: 0,
            resizeY: 0,
            shearX: 0,
            shearY: 0,
            curve: 0
          };
        })));
        tools.append(button(item.motion ? 'Remove motion' : 'Add motion', () => mutate(() => {
          if (item.motion) delete item.motion;else item.motion = {
            dx: 180,
            dy: 0,
            period: 4,
            phase: 0
          };
        })));
        if (!item.points) tools.append(button('Convert to polygon', () => mutate(() => {
          const outline = G.localPoints(item),
            stride = Math.max(1, Math.ceil(outline.length / 32));
          item.points = outline.filter((_, index) => index % stride === 0);
          delete item.shape;
          delete item.edges;
        })));else {
          tools.append(button('+ Vertex', () => mutate(() => {
            const index = vertex < 0 ? 0 : vertex,
              a = item.points[index],
              b = item.points[(index + 1) % item.points.length],
              control = item.edges?.[index];
            item.edges ||= Array(item.points.length).fill(null);
            const midpoint = control ? {
              x: (a.x + 2 * control.cx + b.x) / 4,
              y: (a.y + 2 * control.cy + b.y) / 4
            } : {
              x: (a.x + b.x) / 2,
              y: (a.y + b.y) / 2
            };
            item.points.splice(index + 1, 0, midpoint);
            item.edges[index] = control ? {
              cx: (a.x + control.cx) / 2,
              cy: (a.y + control.cy) / 2
            } : null;
            item.edges.splice(index + 1, 0, control ? {
              cx: (b.x + control.cx) / 2,
              cy: (b.y + control.cy) / 2
            } : null);
            vertex = index + 1;
          })));
          const removeVertex = button('− Vertex', () => mutate(() => {
            if (item.edges) {
              item.edges[(vertex - 1 + item.points.length) % item.points.length] = null;
              item.edges.splice(vertex, 1);
            }
            item.points.splice(vertex, 1);
            vertex = -1;
          }));
          removeVertex.disabled = vertex < 0 || item.points.length <= 3;
          tools.append(removeVertex);
        }
        panel.append(tools);
      }
      if (item.points) {
        const index = edge >= 0 && edge < item.points.length ? edge : Math.max(0, vertex);
        const row = document.createElement('div');
        row.className = 'control control-row';
        const label = document.createElement('label');
        label.textContent = 'Curve edge';
        const select = document.createElement('select');
        item.points.forEach((p, index) => {
          const option = document.createElement('option');
          option.value = index;
          option.textContent = String(index + 1);
          select.append(option);
        });
        select.value = index;
        select.onchange = () => {
          edge = Number(select.value);
          refresh();
        };
        row.append(label, select);
        panel.append(row);
        const a = item.points[index],
          b = item.points[(index + 1) % item.points.length];
        panel.append(button(item.edges?.[index] ? 'Straighten edge' : 'Curve edge', () => mutate(() => {
          item.edges ||= Array(item.points.length).fill(null);
          item.edges[index] = item.edges[index] ? null : {
            cx: (a.x + b.x) / 2,
            cy: (a.y + b.y) / 2 - 50
          };
          edge = index;
        })));
        if (item.edges?.[index]) {
          field(panel, 'Control X', item.edges[index].cx, v => item.edges[index].cx = v);
          field(panel, 'Control Y', item.edges[index].cy, v => item.edges[index].cy = v);
        }
      }
      if (item.kind === 'surface') {
        const transform = item.transform || {
          scaleX: 1,
          scaleY: 1,
          shearX: 0,
          shearY: 0
        };
        for (const [key, label, defaultValue] of [['scaleX', 'Scale X', 1], ['scaleY', 'Scale Y', 1], ['shearX', 'Shear X', 0], ['shearY', 'Shear Y', 0]]) field(panel, label, transform[key] ?? defaultValue, v => {
          item.transform = {
            ...transform,
            [key]: v
          };
        }, {
          min: key.startsWith('scale') ? .15 : -2,
          max: key.startsWith('scale') ? 8 : 2,
          step: .05
        });
      }
      if (item.animation) {
        for (const [key, label, min, max, step] of [['period', 'Animation period', .2, 120, .1], ['translateX', 'Translate X', -2000, 2000, 10], ['translateY', 'Translate Y', -2000, 2000, 10], ['rotate', 'Rotate sweep (rad)', -6.28, 6.28, .05], ['rotationSpeed', 'Spin (rad/s)', -3, 3, .05], ['resizeX', 'Resize X', -.8, 4, .05], ['resizeY', 'Resize Y', -.8, 4, .05], ['shearX', 'Animate shear X', -2, 2, .05], ['shearY', 'Animate shear Y', -2, 2, .05], ['curve', 'Curve morph', -500, 500, 5]]) field(panel, label, item.animation[key] ?? (key === 'period' ? 6 : 0), v => item.animation[key] = v, {
          min,
          max,
          step
        });
      }
      if (item.motion) {
        field(panel, 'Move X', item.motion.dx, v => item.motion.dx = v);
        field(panel, 'Move Y', item.motion.dy, v => item.motion.dy = v);
        field(panel, 'Period (s)', item.motion.period, v => item.motion.period = v, {
          min: 0.2,
          max: 120,
          step: 0.1
        });
      }
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = 'Drag the body, corners or polygon vertices. Blue edge handles create curves. The round handle rotates.';
      panel.append(note);
    } else {
      const d = DB.world.definition;
      field(panel, 'Name', d.name, v => d.name = v, {
        type: 'text'
      });
      field(panel, 'Width', d.width, v => d.width = v, {
        min: 200,
        max: 100000
      });
      field(panel, 'Height', d.height, v => d.height = v, {
        min: 200,
        max: 100000
      });
      field(panel, 'Spawn X', d.spawn.x, v => d.spawn.x = v);
      field(panel, 'Spawn Y', d.spawn.y, v => d.spawn.y = v);
      const browse = document.createElement('select');
      const op = document.createElement('option');
      op.textContent = 'Find item…';
      op.value = '';
      browse.append(op);
      for (const i of d.items) {
        const o = document.createElement('option');
        o.value = i.id;
        o.textContent = i.id;
        browse.append(o);
      }
      browse.onchange = () => {
        selected = browse.value;
        const i = selection();
        if (i) {
          camera.x = i.x;
          camera.y = i.y;
          DB.render.updateCamera();
          refresh();
        }
      };
      panel.append(browse);
      panel.append(button('Import level', levelImport));
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = 'Drag empty space to pan. Pinch or use the mouse wheel to zoom. Select the blob to move the playtest position.';
      panel.append(note);
    }
  }
  DB.events.on('tools:changed', () => {
    if (active) refresh();
  });
  return {
    get active() {
      return active;
    },
    get selected() {
      return selected;
    },
    get vertex() {
      return vertex;
    },
    camera,
    selection,
    rotationHandle,
    curveHandles,
    toggle,
    down,
    move,
    up,
    cancelGesture,
    zoomAt,
    fit,
    refresh,
    levelExport,
    levelImport,
    state: () => ({
      active,
      selected,
      vertex,
      undo: history.length,
      redo: future.length
    }),
    key(e) {
      if (e.key === 'Delete' || e.key === 'Backspace') remove();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo(e.shiftKey);
      }
    },
    newLevel() {
      if (!active) toggle();
      mutate(() => {
        DB.world.setDefinition(DB.levels.blank());
        selected = null;
        DB.world.player.x = 150;
        DB.world.player.y = 980;
      });
      fit();
    }
  };
})();
(() => {
  for (const tool of [{
    id: 'platform',
    label: 'Platform',
    defaults: {
      kind: 'surface',
      w: 200,
      h: 30,
      material: 'solid',
      grip: 0.45
    }
  }, {
    id: 'block',
    label: 'Block',
    defaults: {
      kind: 'surface',
      w: 130,
      h: 130,
      material: 'solid',
      grip: 0.45
    }
  }, {
    id: 'ramp',
    label: 'Polygon ramp',
    defaults: {
      kind: 'surface',
      w: 200,
      h: 120,
      material: 'solid',
      grip: 0.45,
      points: [{
        x: -100,
        y: 60
      }, {
        x: 100,
        y: -60
      }, {
        x: 100,
        y: 60
      }]
    }
  }, {
    id: 'orb',
    label: 'Movable orb',
    defaults: {
      kind: 'orb',
      w: 38,
      h: 38
    }
  }, {
    id: 'anchor',
    label: 'Tether anchor',
    defaults: {
      kind: 'anchor',
      w: 24,
      h: 24
    }
  }, {
    id: 'checkpoint',
    label: 'Checkpoint',
    defaults: {
      kind: 'checkpoint',
      w: 26,
      h: 60
    }
  }, {
    id: 'goal',
    label: 'Goal',
    defaults: {
      kind: 'goal',
      w: 36,
      h: 80
    }
  }]) DB.tools.add(tool);
})();
DB.tools.add({
  id: 'sphere',
  label: 'Circle / sphere',
  defaults: {
    kind: 'surface',
    shape: 'ellipse',
    w: 240,
    h: 240,
    material: 'solid',
    grip: .45
  }
});
DB.tools.add({
  id: 'ellipse',
  label: 'Ellipse',
  defaults: {
    kind: 'surface',
    shape: 'ellipse',
    w: 360,
    h: 140,
    material: 'solid',
    grip: .45
  }
});
DB.tools.add({
  id: 'curved-platform',
  label: 'Curved polygon',
  defaults: {
    kind: 'surface',
    w: 360,
    h: 150,
    material: 'solid',
    grip: .45,
    points: [{
      x: -180,
      y: -30
    }, {
      x: 180,
      y: -30
    }, {
      x: 180,
      y: 120
    }, {
      x: -180,
      y: 120
    }],
    edges: [{
      cx: 0,
      cy: -150
    }, null, null, null]
  }
});
