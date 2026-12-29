// Only the caller can supply storage and the catalog used to resolve legacy names.
export const STORAGE_KEY = 'home.projectCards';
const MAX_LENGTH = 1024 * 1024;

export class CardDataError extends Error {
  constructor(code, path = '') {
    super(path ? code + ' at ' + path : code);
    this.name = 'CardDataError';
    this.code = code;
    this.path = path;
  }
}

function check(condition, path) {
  if (!condition) throw new CardDataError('INVALID_DATA', path);
}

function record(value, keys, path) {
  check(value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length
    && keys.every(key => Object.hasOwn(value, key)), path);
}

function label(value, path) {
  check(typeof value === 'string' && value.length > 0 && value.length <= 256
    && value.trim() === value && value.isWellFormed() && !/[\x00-\x1f\x7f]/u.test(value), path);
  return value;
}

function timestamp(value, path) {
  check(Number.isSafeInteger(value) && value >= 0, path);
  // Date clips out-of-range milliseconds and normalizes -0 before a JSON round trip.
  const ms = new Date(value).getTime();
  check(Number.isFinite(ms), path);
  return ms;
}

function project(row, path) {
  record(row, ['id', 'name'], path);
  return { id: label(row.id, path + '.id'), name: label(row.name, path + '.name') };
}

function legacyIndex(catalog) {
  check(Array.isArray(catalog), 'catalog');
  const names = new Map();
  const ids = new Map();
  for (const [i, row] of catalog.entries()) {
    const path = 'catalog[' + i + ']';
    const { id, name } = project(row, path);
    check(!ids.has(id) || ids.get(id) === name, path);
    ids.set(id, name);
    // A null entry stays ambiguous even if a candidate is repeated later.
    names.set(name, names.has(name) && names.get(name) !== id ? null : id);
  }
  return names;
}

function decode(text, catalog) {
  check(typeof text === 'string', 'input');
  if (text.length > MAX_LENGTH) throw new CardDataError('TOO_LARGE');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new CardDataError('INVALID_JSON');
  }
  record(data, ['version', 'favorites', 'recent'], 'root');
  if (data.version !== 1 && data.version !== 2) {
    throw new CardDataError('UNSUPPORTED_VERSION', 'version');
  }
  check(Array.isArray(data.favorites), 'favorites');
  check(Array.isArray(data.recent), 'recent');

  const names = data.version === 1 ? legacyIndex(catalog) : null;
  function resolve(name, path) {
    const id = names.get(label(name, path));
    if (id === undefined) throw new CardDataError('UNKNOWN_NAME', path);
    if (id === null) throw new CardDataError('AMBIGUOUS_NAME', path);
    return { id, name };
  }

  const favorites = data.favorites.map((row, i) => {
    const path = 'favorites[' + i + ']';
    return names ? resolve(row, path) : project(row, path);
  });
  const recent = data.recent.map((row, i) => {
    const path = 'recent[' + i + ']';
    record(row, names ? ['name', 'viewedAt'] : ['id', 'name', 'viewedAt'], path);
    const card = names ? resolve(row.name, path + '.name')
      : project({ id: row.id, name: row.name }, path);
    return { ...card, viewedAt: timestamp(row.viewedAt, path + '.viewedAt') };
  });
  return { favorites, recent };
}

function empty() {
  return { version: 2, favorites: [], recent: [] };
}

// First label wins across both lists. Only the timestamp takes the maximum.
function combine(...sources) {
  const names = new Map();
  const favorites = new Set();
  const recent = new Map();
  for (const source of sources) {
    for (const { id, name } of source.favorites) {
      if (!names.has(id)) names.set(id, name);
      favorites.add(id);
    }
    for (const { id, name, viewedAt } of source.recent) {
      if (!names.has(id)) names.set(id, name);
      if (!recent.has(id) || recent.get(id) < viewedAt) recent.set(id, viewedAt);
    }
  }

  const card = id => ({ id, name: names.get(id) });
  return {
    version: 2,
    favorites: Array.from(favorites, card),
    recent: Array.from(recent, ([id, viewedAt]) => ({ ...card(id), viewedAt }))
      .sort((a, b) => b.viewedAt - a.viewedAt),
  };
}

function encode(data) {
  const text = JSON.stringify(data);
  if (text.length > MAX_LENGTH) throw new CardDataError('TOO_LARGE');
  return text;
}

/** Preview or migrate a JSON string without reading or writing any storage. */
export function migrateProjectCards(text, catalog = []) {
  const data = combine(decode(text, catalog));
  encode(data); // The expanded v1 result must itself be importable.
  return data;
}

/** One instance per offline homepage. Storage, if supplied, must be synchronous. */
export function createProjectCards({ storage = null, catalog = [] } = {}) {
  let data = empty();
  let mode = 'memory';
  let issue = null;

  if (storage != null) {
    let text;
    try {
      if (typeof storage.setItem !== 'function' || typeof storage.removeItem !== 'function') {
        throw new TypeError();
      }
      text = storage.getItem(STORAGE_KEY);
      mode = 'persistent';
    } catch {
      issue = 'STORAGE_UNAVAILABLE';
    }

    if (mode === 'persistent' && text !== null) {
      try {
        data = migrateProjectCards(text, catalog);
      } catch (error) {
        if (!(error instanceof CardDataError)) throw error;
        // Preserve an unreadable backup until an explicit replace or full clear.
        mode = 'blocked';
        issue = error.code;
      }
    }
  }

  function current() {
    if (mode === 'blocked') throw new CardDataError('STORAGE_BLOCKED');
    return data;
  }

  function commit(next, remove = false) {
    const text = encode(next);
    if (mode !== 'memory') {
      try {
        if (remove) storage.removeItem(STORAGE_KEY);
        else storage.setItem(STORAGE_KEY, text);
      } catch {
        throw new CardDataError(remove ? 'STORAGE_REMOVE_FAILED' : 'STORAGE_WRITE_FAILED');
      }
      mode = 'persistent';
      issue = null;
    }
    data = next;
  }

  return {
    get status() {
      return { mode, issue };
    },
    snapshot() {
      return structuredClone(current());
    },
    exportJSON() {
      return encode(current());
    },
    importJSON(text, strategy = 'merge') {
      check(strategy === 'merge' || strategy === 'replace', 'strategy');
      const incoming = migrateProjectCards(text, catalog);
      commit(strategy === 'replace' ? incoming : combine(current(), incoming));
    },
    addFavorite(card) {
      commit(combine(current(), { favorites: [project(card, 'card')], recent: [] }));
    },
    removeFavorite(id) {
      label(id, 'id');
      const state = current();
      commit({ ...state, favorites: state.favorites.filter(card => card.id !== id) });
    },
    visit(card, viewedAt) {
      const row = { ...project(card, 'card'), viewedAt: timestamp(viewedAt, 'viewedAt') };
      commit(combine(current(), { favorites: [], recent: [row] }));
    },
    clear(scope) {
      check(scope === 'favorites' || scope === 'recent' || scope === 'all', 'scope');
      if (scope === 'all') commit(empty(), true);
      else commit({ ...current(), [scope]: [] });
    },
  };
}
