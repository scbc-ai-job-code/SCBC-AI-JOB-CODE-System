// Remembers the last few things each user did, so the Dashboard can show "Recent Activity".
// Saved only in this browser (localStorage), not in Firebase.
const KEY = (uid) => `mx-activity-${uid}`;

export function getActivity(uid) {
  try { return JSON.parse(localStorage.getItem(KEY(uid))) || []; } catch { return []; }
}

export function logActivity(uid, kind, text) {
  try {
    const list = getActivity(uid);
    if (list[0] && list[0].text === text) return; // same thing twice in a row: skip
    list.unshift({ kind, text, ts: Date.now() });
    localStorage.setItem(KEY(uid), JSON.stringify(list.slice(0, 20)));
  } catch { /* storage blocked: just skip */ }
}

export function whenText(ts) {
  const d = new Date(ts), now = new Date();
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `Today, ${time}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${time}`;
}