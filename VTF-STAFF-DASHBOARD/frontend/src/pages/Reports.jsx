import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { ErrorNote, Loading, PageHeader, StatusBadge } from '../components/ui';
import { DONE, downloadText, fmtDate, money, toCSV } from '../utils/format';

const REPORTS = {
  monthly: 'Monthly VAT filing report', quarterly: 'Quarterly VAT filing report', customer: 'Customer filing summary', pending: 'Pending filing report',
  completed: 'Completed filing report', payable: 'VAT payable summary', credit: 'VAT credit position summary', staff: 'Staff performance report',
};
const FIL_COLS = [
  { label: 'Reference', get: (f) => f.reference }, { label: 'Customer', get: (f) => f.customerName }, { label: 'TIN', get: (f) => f.tin }, { label: 'Period', get: (f) => f.periodLabel },
  { label: 'Taxable sales', get: (f) => f.totals?.totalTaxableSales, num: 1 }, { label: 'Output VAT', get: (f) => f.totals?.outputVat, num: 1 }, { label: 'Eligible input VAT', get: (f) => f.totals?.eligibleInputVat, num: 1 },
  { label: 'Net VAT', get: (f) => f.totals?.netVat, num: 1 }, { label: 'Status', get: (f) => f.status, badge: 1 }, { label: 'Staff', get: (f) => f.assignedStaffName },
];
const isoY = (d) => d.toISOString().slice(0, 10);

export default function Reports() {
  const now = new Date();
  const [type, setType] = useState('monthly');
  const [range, setRange] = useState({ from: isoY(new Date(now.getFullYear(), 0, 1)), to: isoY(now) });
  const { data, loading, error } = useAsync(() => api('listFilings', { from: range.from, to: range.to }), [range.from, range.to]);
  const live = (data?.filings || []).filter((f) => f.status !== 'amended');

  const { cols, rows, cards, chart } = useMemo(() => {
    const sum = (a, k) => a.reduce((s, f) => s + (f.totals?.[k] || 0), 0);
    let r = live, cols = FIL_COLS;
    if (type === 'monthly') r = live.filter((f) => f.periodType === 'monthly');
    if (type === 'quarterly') r = live.filter((f) => f.periodType === 'quarterly');
    if (type === 'pending') r = live.filter((f) => !DONE.includes(f.status));
    if (type === 'completed') r = live.filter((f) => DONE.includes(f.status));
    if (type === 'payable') r = live.filter((f) => f.totals?.position === 'payable');
    if (type === 'credit') r = live.filter((f) => f.totals?.position === 'credit');
    if (type === 'customer') {
      const m = {};
      live.forEach((f) => { const c = (m[f.customerId] ||= { name: f.customerName, tin: f.tin, filings: 0, completed: 0, out: 0, inp: 0, net: 0 }); c.filings++; if (DONE.includes(f.status)) c.completed++; c.out += f.totals?.outputVat || 0; c.inp += f.totals?.eligibleInputVat || 0; c.net += f.totals?.netVat || 0; });
      r = Object.values(m); cols = [{ label: 'Customer', get: (x) => x.name }, { label: 'TIN', get: (x) => x.tin }, { label: 'Filings', get: (x) => x.filings }, { label: 'Completed', get: (x) => x.completed }, { label: 'Output VAT', get: (x) => x.out, num: 1 }, { label: 'Eligible input VAT', get: (x) => x.inp, num: 1 }, { label: 'Net VAT', get: (x) => x.net, num: 1 }];
    }
    if (type === 'staff') {
      const m = {};
      live.forEach((f) => { const s = (m[f.assignedStaffId] ||= { name: f.assignedStaffName, total: 0, completed: 0, pending: 0, review: 0 }); s.total++; if (DONE.includes(f.status)) s.completed++; else s.pending++; if (['ready_for_review', 'under_review', 'resubmitted'].includes(f.status)) s.review++; });
      r = Object.values(m); cols = [{ label: 'Staff', get: (x) => x.name }, { label: 'Filings', get: (x) => x.total }, { label: 'Completed', get: (x) => x.completed }, { label: 'Pending', get: (x) => x.pending }, { label: 'In review', get: (x) => x.review }, { label: 'Completion %', get: (x) => (x.total ? Math.round((x.completed / x.total) * 100) : 0) }];
    }
    const isF = cols === FIL_COLS;
    const cards = isF ? [['Filings', r.length], ['Taxable sales', money(sum(r, 'totalTaxableSales'))], ['Output VAT', money(sum(r, 'outputVat'))], ['Eligible input VAT', money(sum(r, 'eligibleInputVat'))], ['Net VAT', money(sum(r, 'netVat'))]] : [['Rows', r.length]];
    const by = {};
    (isF ? r : []).forEach((f) => { (by[f.periodLabel] ||= { name: f.periodLabel, count: 0 }).count++; });
    return { cols, rows: r, cards, chart: isF ? Object.values(by).slice(0, 18) : r.map((x) => ({ name: x.name, count: x.total ?? x.filings })) };
  }, [live, type]);

  return (
    <div className="page">
      <PageHeader title="Reports & analytics" sub="Built from live Firestore data · filtered by taxable-period start date">
        <button className="btn btn-ghost btn-sm" onClick={() => downloadText(`${type}-report.csv`, toCSV(rows, cols))}>Export CSV</button>
        <button className="btn btn-ghost btn-sm" onClick={() => window.print()}>Print / Save as PDF</button>
      </PageHeader>
      <div className="panel mb-3 noprint"><div className="pb row g-2"><div className="col-md-4"><select className="form-select" value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(REPORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="col-md-2"><input type="date" className="form-control" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div><div className="col-md-2"><input type="date" className="form-control" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div></div></div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : (<>
        <h5 className="d-none d-print-block">{REPORTS[type]} · {fmtDate(range.from)} – {fmtDate(range.to)}</h5>
        <div className="ledger mb-3" style={{ gridTemplateColumns: `repeat(${Math.min(5, cards.length)},1fr)` }}>{cards.map(([l, v]) => <a key={l}><small>{l}</small><b style={{ fontSize: 17 }}>{v}</b></a>)}</div>
        <div className="panel mb-3 noprint"><div className="ph">Chart</div><div className="pb" style={{ height: 220 }}><ResponsiveContainer><BarChart data={chart}><CartesianGrid stroke="#26364d" vertical={false} /><XAxis dataKey="name" stroke="#94A3B8" fontSize={10} /><YAxis allowDecimals={false} stroke="#94A3B8" fontSize={11} /><Tooltip contentStyle={{ background: '#0B101B', border: '1px solid #26364d' }} /><Bar dataKey="count" name="Count" fill="#14B8A6" /></BarChart></ResponsiveContainer></div></div>
        <div className="panel"><div className="tscroll"><table className="dt"><thead><tr>{cols.map((c) => <th key={c.label} className={c.num ? 'r' : ''}>{c.label}</th>)}</tr></thead><tbody>
          {rows.map((r, i) => (<tr key={i}>{cols.map((c) => <td key={c.label} className={c.num ? 'r num' : ''}>{c.badge ? <StatusBadge status={c.get(r)} /> : c.num ? money(c.get(r)) : c.get(r)}</td>)}</tr>))}
          {!rows.length && <tr><td colSpan={cols.length} className="text-center text-secondary p-4">No records in this range.</td></tr>}
        </tbody></table></div></div></>)}
    </div>
  );
}
