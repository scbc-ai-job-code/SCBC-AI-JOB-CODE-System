export const money = (n) => {
  if (n === null || n === undefined || n === '') return '—';
  const v = Number(n);
  return `${v < 0 ? '−' : ''}Rs. ${Math.abs(v).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
export const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (v) => (v ? new Date(v).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const BUSINESS_TYPES = ['Sole Proprietorship', 'Partnership', 'Private Limited Company', 'Public Limited Company', 'Other'];
export const VAT_STATUSES = { registered: 'Registered', pending: 'Registration pending', deregistered: 'Deregistered', not_registered: 'Not registered' };
export const CYCLES = { 1: 'Jan / Apr / Jul / Oct', 2: 'Feb / May / Aug / Nov', 3: 'Mar / Jun / Sep / Dec' };
export const STATUS = {
  not_started: { label: 'Not Started', tone: 'muted' }, draft: { label: 'Draft', tone: 'amber' }, in_progress: { label: 'In Progress', tone: 'amber' },
  ready_for_review: { label: 'Ready for Review', tone: 'teal' }, under_review: { label: 'Under Review', tone: 'teal' },
  correction_required: { label: 'Correction Required', tone: 'red' }, resubmitted: { label: 'Resubmitted', tone: 'teal' },
  completed: { label: 'Completed', tone: 'green' }, amended: { label: 'Amended', tone: 'muted' },
};
export const DOC_CATEGORIES = { sales_invoice: 'Sales invoice', purchase_invoice: 'Purchase invoice', import_document: 'Import document', export_document: 'Export document', credit_note: 'Credit note', debit_note: 'Debit note', other: 'Other' };
export const DONE = ['completed', 'amended'];
export const todayISO = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
export const prevMonthYM = () => { const t = todayISO(); const y = +t.slice(0, 4), m = +t.slice(5, 7); return m === 1 ? { year: y - 1, month: 12 } : { year: y, month: m - 1 }; };

export function toCSV(rows, cols) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.map((c) => esc(c.label)).join(','), ...rows.map((r) => cols.map((c) => esc(c.get(r))).join(','))].join('\n');
}
export function downloadText(name, text, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
