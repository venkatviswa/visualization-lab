// Pure planner shared by the toolkit and browser. No DOM, downloads or Node dependencies.
const own = (obj, key) => Object.hasOwn(obj, key);
const identifier = '^[a-z][a-z0-9_-]{0,63}$';
const roles = ['layout', 'animation', 'supporting', 'style'];
const fields = ['schemaVersion', 'id', 'primary', 'form', 'strategy', 'constraints', ...roles];
const constraints = ['dimension', 'offline', 'accessible'];

function fail(field, reason) {
  throw new TypeError(field + ': ' + reason);
}
function object(value, keys, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected an object');
  for (const key of Object.keys(value)) if (!keys.includes(key)) fail(path + '.' + key, 'unknown field');
}
function oneOf(value, options, path) {
  if (!options.includes(value)) fail(path, 'expected one of ' + options.join(', '));
}

export function createPlanner({ libraries, composition }) {
  const { schemaVersion, roles: parts, presets } = composition;
  if (schemaVersion !== 1) fail('catalog.schemaVersion', 'expected 1');
  const views = new Map(libraries.map(l => [l.id, l.dim.split('/')]));
  const ids = [...views.keys()];
  if (ids.length !== libraries.length) fail('libraries', 'duplicate primary ID');
  object(parts, roles, 'roles');
  for (const role of roles) {
    for (const [name, part] of Object.entries(parts[role])) {
      if (part.source !== undefined) oneOf(part.source, ids, role + '.' + name + '.source');
      if (part.for === '*') continue;
      if (!Array.isArray(part.for) || !part.for.length) fail(role + '.' + name, 'missing allowed primaries');
      for (const id of part.for) oneOf(id, ids, role + '.' + name + '.for');
    }
  }
  object(presets, ids, 'presets');
  for (const [id, preset] of Object.entries(presets)) object(preset, roles, 'presets.' + id);

  function plan(input) {
    const data = typeof input === 'string' ? { primary: input } : input;
    object(data, fields, 'composition');
    const { primary, id = primary } = data;
    oneOf(primary, ids, 'primary');
    if (data.schemaVersion !== undefined && data.schemaVersion !== schemaVersion) fail('schemaVersion', 'expected 1');
    if (typeof id !== 'string' || !new RegExp(identifier).test(id)) fail('id', 'use 1–64 lowercase letters, digits, _ or - starting with a letter');
    const spec = { schemaVersion, id, primary };
    for (const field of ['form', 'strategy']) {
      if (data[field] === undefined) continue;
      if (typeof data[field] !== 'string' || !data[field].trim()) fail(field, 'expected nonblank text');
      spec[field] = data[field].trim();
    }
    const defaults = own(presets, primary) ? presets[primary] : {};
    const compatible = (role, value, path) => {
      oneOf(value, Object.keys(parts[role]), path);
      const allowed = parts[role][value].for;
      if (allowed !== '*' && !allowed.includes(primary))
        fail(path, value + ' cannot accompany ' + primary + '. Use with ' + allowed.join(', '));
    };
    for (const role of ['layout', 'animation', 'style']) {
      const value = data[role] === undefined ? defaults[role] : data[role];
      if (value === undefined) continue;
      compatible(role, value, role);
      if (defaults[role] && defaults[role] !== value) fail(role, primary + ' requires ' + defaults[role]);
      spec[role] = value;
    }
    spec.style ??= 'default';
    const extras = data.supporting === undefined ? [] : data.supporting;
    if (!Array.isArray(extras)) fail('supporting', 'expected an array of component IDs');
    if (new Set(extras).size !== extras.length) fail('supporting', 'remove duplicate IDs');
    spec.supporting = [...new Set([...(defaults.supporting || []), ...extras])];
    spec.supporting.forEach((name, i) => compatible('supporting', name, 'supporting[' + i + ']'));
    const limits = data.constraints === undefined ? {} : data.constraints;
    object(limits, constraints, 'constraints');
    if (limits.dimension !== undefined) oneOf(limits.dimension, views.get(primary), 'constraints.dimension for ' + primary);
    for (const key of ['offline', 'accessible']) {
      if (limits[key] !== undefined && typeof limits[key] !== 'boolean') fail('constraints.' + key, 'expected true or false');
    }
    spec.constraints = { ...limits };
    // Only the exact built-in component set can use the single-ID builder unchanged.
    const presetOnly = ['layout','animation','style'].every(k => spec[k] === (defaults[k] ?? (k === 'style' ? 'default' : undefined)))
      && spec.supporting.length === (defaults.supporting || []).length;
    return { lib: primary, composition: spec, buildMode: presetOnly ? 'preset' : 'composite' };
  }
  const primary = libraries.map(({ id, name, dim }) => ({ id, name, dim, preset: plan(id).composition }));
  const catalog = { schemaVersion, primary, roles: parts };
  return { plan, catalog };
}

export function inputSchema({ schemaVersion, primary, roles }) {
  const text = { type: 'string', pattern: '\\S' };
  const names = { enum: primary.map(p => p.id) };
  const role = key => ({ enum: Object.keys(roles[key]) });
  const properties = {
    schemaVersion: { const: schemaVersion }, primary: names, id: { type: 'string', pattern: identifier },
    form: text, strategy: text, layout: role('layout'), animation: role('animation'), style: role('style'),
    supporting: { type: 'array', uniqueItems: true, items: role('supporting') },
    constraints: { type: 'object', additionalProperties: false, properties: {
      dimension: { enum: ['2D', '3D'] }, offline: { type: 'boolean' }, accessible: { type: 'boolean' }
    } }
  };
  const restrictions = primary.map(({ id, dim }) => {
    const allowed = key => {
      const values = Object.entries(roles[key]).filter(([, part]) =>
        part.for === '*' || part.for.includes(id)).map(([name]) => name);
      return values.length ? { enum: values } : false;
    };
    return {
      if: { properties: { primary: { const: id } } },
      then: { properties: {
        layout: allowed('layout'), animation: allowed('animation'), style: allowed('style'),
        supporting: { type: 'array', items: allowed('supporting') },
        constraints: { type: 'object', properties: { dimension: { enum: dim.split('/') } } }
      } }
    };
  });
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Visualization Lab composition',
    oneOf: [names, { type: 'object', required: ['primary'], additionalProperties: false, properties, allOf: restrictions }] };
}

// The primary head already owns its CSS, module map and inline setup. Only add
// scripts for explicitly requested roles. Never accept a URL from lesson JSON.
export function createResolver(source) {
  const { plan, catalog } = createPlanner(source);
  const components = new Map(Object.values(catalog.roles).flatMap(group => Object.entries(group)));
  const scripts = new Map(source.libraries.map(l => {
    const paths = [...l.head.matchAll(/<script src="\{\{CDN\}\}([^"]+)">/g)].map(m => m[1]);
    return [l.id, paths];
  }));
  function resolve(input, expected) {
    const result = plan(input);
    const { composition: c, lib } = result;
    if (expected && expected !== lib) fail('primary', 'expected ' + expected + ', received ' + lib);
    const pins = new Map(), paths = new Set(), active = new Set(), done = new Set();
    function add(path) {
      const match = path.match(/^((?:@[^/]+\/)?[^@/]+)@([^/]+)\//);
      if (!match) fail('asset', 'missing catalog version on ' + path);
      const [, name, version] = match;
      if (pins.has(name) && pins.get(name) !== version) fail('asset', 'conflicting versions for ' + name);
      pins.set(name, version);
      paths.add(path);
    }
    for (const path of scripts.get(lib)) add(path);
    const primaryCount = paths.size;
    function visit(name) {
      if (!name || done.has(name)) return;
      if (active.has(name)) fail('dependency', 'cycle at ' + name);
      const part = components.get(name);
      if (!part) fail('dependency', 'unknown component ' + name);
      active.add(name);
      for (const dep of part.requires || []) visit(dep);
      if (part.asset) add(part.asset);
      if (part.source) {
        const pkg = part.package || name;
        const matched = scripts.get(part.source).filter(p => p.startsWith(pkg + '@'));
        if (matched.length !== 1) fail('asset', 'expected one pinned script for ' + name);
        add(matched[0]);
      }
      done.add(name);
      active.delete(name);
    }
    for (const id of [c.layout, c.animation, ...c.supporting, c.style]) visit(id);
    return { ...result, scripts: [...paths], extraScripts: [...paths].slice(primaryCount) };
  }
  return resolve;
}

// Caller supplies the expanded primary head, including any local CSS and import map.
export function composedHead(head, resolved, cdn) {
  const extra = resolved.extraScripts.map(path => '<script src="' + cdn + path + '"></script>').join('');
  return head + extra + '<script>window.labViews=' + labViews.toString() + ';</script>';
}

// One host renderer controls named, independently owned child surfaces.
// Renderers receive the same model snapshot, clock and selection on every draw.
function labViews(modelFn, views) {
  const entries = Object.entries(views);
  if (!entries.length || new Set(Object.values(views)).size !== entries.length) throw new Error('Assign each surface its own view');
  let root, snapshot, time = 0, selected = null, mounted = [];
  function paint() {
    for (const view of mounted) view.draw(snapshot, time, selected);
  }
  function select(value) { selected = value; paint(); }
  function destroy() {
    for (const view of mounted.splice(0).reverse()) view.destroy?.();
    root?.replaceChildren();
    root = null;
    snapshot = selected = null;
    time = 0;
  }
  return {
    mount(target, params) {
      if (root) destroy();
      root = target;
      snapshot = modelFn(params);
      try {
        for (const [name, view] of entries) {
          const slot = document.createElement('div');
          slot.dataset.surface = name;
          root.append(slot);
          mounted.push(view);
          view.mount(slot, select);
        }
        paint();
      } catch (error) { destroy(); throw error; }
    },
    update(params) { snapshot = modelFn(params); time = 0; selected = null; paint(); },
    get duration() { return snapshot?.duration; },
    get markers() { return snapshot?.markers; },
    get markerLabels() { return snapshot?.markerLabels; },
    seek(seconds) { time = seconds; paint(); },
    destroy
  };
}
