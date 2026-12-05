// Firestore Timestamp | Date | ISO string -> Date (null if empty). A just-written serverTimestamp() is null until it syncs.
export function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
export const formatDate = (v) => { const d = toDate(v); return d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'; };
export const formatDateTime = (v) => { const d = toDate(v); return d ? `${formatDate(d)} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : '-'; };
export const todayISO = () => new Date().toISOString().slice(0, 10);
