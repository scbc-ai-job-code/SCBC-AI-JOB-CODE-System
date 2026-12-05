// Tiny immutable get/set by path ("members.0.name") so every form field can use one onChange handler.
const toKeys = (p) => (Array.isArray(p) ? p : String(p).split('.')).map((k) => (/^\d+$/.test(k) ? Number(k) : k));

export function getIn(obj, path, fallback = undefined) {
  let cur = obj;
  for (const k of toKeys(path)) {
    if (cur == null) return fallback;
    cur = cur[k];
  }
  return cur === undefined ? fallback : cur;
}

export function setIn(obj, path, value) {
  const [head, ...rest] = toKeys(path);
  const copy = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  copy[head] = rest.length ? setIn(copy[head], rest, value) : value;
  return copy;
}

// Remove undefined values (Firestore rejects them) and trim strings.
export function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object' && !(value instanceof Date) && typeof value.toDate !== 'function') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, clean(v)]));
  }
  return typeof value === 'string' ? value.trim() : value;
}
