import { useState } from 'react';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { ErrorNote, Field, Loading, PageHeader } from '../components/ui';

const EMPTY_RATE = { category: 'standard', rate: 18, effectiveFrom: '', effectiveUntil: '', note: '' };
export default function Settings() {
  const { toast } = useApp();
  const { data, loading, error, reload } = useAsync(() => api('getSettings'), []);
  const [s, setS] = useState(null); const [rate, setRate] = useState(null); const [rid, setRid] = useState(null); const [err, setErr] = useState('');
  const cur = s || data?.settings;
  const wrap = (fn, msg) => async (e) => { e?.preventDefault?.(); setErr(''); try { await fn(); toast(msg); reload(); } catch (x) { setErr(x.message); } };
  if (loading && !data) return <div className="page"><Loading /></div>;
  if (!data) return <div className="page"><PageHeader title="Settings & tax rules" /><ErrorNote error={error || 'Settings could not be loaded.'} /></div>;
  return (
    <div className="page">
      <PageHeader title="Settings & tax rules" sub="Rates, due-date rules and validation are configurable — nothing is hard-coded into the calculation" />
      <ErrorNote error={error || err} />
      <div className="issue warn mb-3">Tax law changes. Verify every rate and rule against the Inland Revenue Department (ird.gov.lk). This application is not an official IRD calculator and does not file returns with the IRD.</div>
      <div className="panel mb-3"><div className="ph">VAT rates (effective-dated) <button className="btn btn-teal btn-sm" onClick={() => { setRate({ ...EMPTY_RATE }); setRid(null); }}>Add rate</button></div>
        {rate && <form className="pb row g-2" style={{ borderBottom: '1px solid var(--line)' }} onSubmit={wrap(async () => { await api('saveTaxRate', { id: rid, rate }); setRate(null); }, 'Rate saved')}>
          <Field label="Category" col="col-md-2"><select className="form-select" value={rate.category} onChange={(e) => setRate({ ...rate, category: e.target.value })}><option value="standard">Standard</option><option value="zero">Zero-rated</option><option value="exempt">Exempt</option></select></Field>
          <Field label="Rate %" col="col-md-1"><input type="number" step="0.01" className="form-control" value={rate.rate} onChange={(e) => setRate({ ...rate, rate: e.target.value })} /></Field>
          <Field label="Effective from" col="col-md-2"><input type="date" required className="form-control" value={rate.effectiveFrom} onChange={(e) => setRate({ ...rate, effectiveFrom: e.target.value })} /></Field>
          <Field label="Effective until" col="col-md-2"><input type="date" className="form-control" value={rate.effectiveUntil || ''} onChange={(e) => setRate({ ...rate, effectiveUntil: e.target.value })} /></Field>
          <Field label="Note" col="col-md-3"><input className="form-control" value={rate.note} onChange={(e) => setRate({ ...rate, note: e.target.value })} /></Field>
          <div className="col-md-2 d-flex align-items-end gap-2"><button className="btn btn-accent">Save</button><button type="button" className="btn btn-ghost" onClick={() => setRate(null)}>Cancel</button></div></form>}
        <div className="tscroll"><table className="dt"><thead><tr><th>Category</th><th>Rate</th><th>From</th><th>Until</th><th>Note</th><th></th></tr></thead><tbody>
          {data.rates.map((r) => (<tr key={r.id}><td>{r.category}</td><td className="num">{r.rate}%</td><td>{r.effectiveFrom}</td><td>{r.effectiveUntil || 'open'}</td><td className="text-secondary">{r.note}</td>
            <td className="r text-nowrap"><button className="btn btn-ghost btn-sm me-1" onClick={() => { setRate({ category: r.category, rate: r.rate, effectiveFrom: r.effectiveFrom, effectiveUntil: r.effectiveUntil || '', note: r.note || '' }); setRid(r.id); }}>Edit</button>
              <button className="btn btn-ghost btn-sm" onClick={wrap(async () => { if (!confirm('Delete this rate?')) throw new Error('Cancelled'); await api('deleteTaxRate', { id: r.id }); }, 'Rate deleted')}>Delete</button></td></tr>))}
        </tbody></table></div></div>
      {cur && <form className="panel" onSubmit={wrap(() => api('saveSettings', { settings: cur }), 'Settings saved')}><div className="ph">General rules</div><div className="pb row g-3">
        <Field label="Firm name" col="col-md-4"><input className="form-control" value={cur.firmName} onChange={(e) => setS({ ...cur, firmName: e.target.value })} /></Field>
        <Field label="Filing due: months after period end" col="col-md-2"><input type="number" min="0" max="6" className="form-control" value={cur.filingDueMonthsAfter} onChange={(e) => setS({ ...cur, filingDueMonthsAfter: e.target.value })} /></Field>
        <Field label="Due day (0 = last day)" col="col-md-2"><input type="number" min="0" max="28" className="form-control" value={cur.filingDueDay} onChange={(e) => setS({ ...cur, filingDueDay: e.target.value })} /></Field>
        <Field label="Deadline warning (days)" col="col-md-2"><input type="number" min="1" className="form-control" value={cur.deadlineWarningDays} onChange={(e) => setS({ ...cur, deadlineWarningDays: e.target.value })} /></Field>
        <Field label="Max upload (MB, ≤7)" col="col-md-2"><input type="number" min="1" max="7" className="form-control" value={cur.maxUploadMB} onChange={(e) => setS({ ...cur, maxUploadMB: e.target.value })} /></Field>
        <Field label="TIN validation pattern (regex)" col="col-md-6" hint="Loose by default — tighten once you have verified the IRD format"><input className="form-control" value={cur.tinPattern} onChange={(e) => setS({ ...cur, tinPattern: e.target.value })} /></Field>
        <Field label="VAT number pattern (regex)" col="col-md-6"><input className="form-control" value={cur.vatPattern} onChange={(e) => setS({ ...cur, vatPattern: e.target.value })} /></Field>
        <div className="col-12"><button className="btn btn-accent">Save settings</button></div></div></form>}
    </div>
  );
}
