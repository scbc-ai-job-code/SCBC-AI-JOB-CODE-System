import { useState } from 'react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { ErrorNote, Field } from './ui';
import { BUSINESS_TYPES, CYCLES, VAT_STATUSES } from '../utils/format';

const EMPTY = { name: '', brn: '', tin: '', vatNumber: '', phone: '', email: '', address: '', businessType: 'Private Limited Company', industry: '', vatRegDate: '', vatStatus: 'registered', notes: '', taxPeriodType: 'monthly', quarterCycle: 1, assignedStaffId: '' };

export default function CustomerForm({ initial, id, onSaved }) {
  const { staff, toast } = useApp();
  const [c, setC] = useState({ ...EMPTY, ...(initial || {}) });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const r = await api('saveCustomer', { id, customer: c }); toast(id ? 'Customer updated' : 'Customer registered'); onSaved?.({ id: r.id, ...c }); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit}>
      <div className="panel mb-3"><div className="ph">Business information</div><div className="pb row g-3">
        <Field label="Customer / company name *" col="col-md-6"><input className="form-control" value={c.name} onChange={set('name')} required /></Field>
        <Field label="TIN *" hint="Mandatory and unique"><input className="form-control" value={c.tin} onChange={set('tin')} required /></Field>
        <Field label="Business registration no. (optional)" col="col-md-2"><input className="form-control" value={c.brn} onChange={set('brn')} /></Field>
        <Field label="VAT registration status *"><select className="form-select" value={c.vatStatus} onChange={set('vatStatus')}>{Object.entries(VAT_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label={`VAT registration no.${c.vatStatus === 'registered' ? ' *' : ''}`}><input className="form-control" value={c.vatNumber} onChange={set('vatNumber')} /></Field>
        <Field label="VAT registration date"><input type="date" className="form-control" value={c.vatRegDate} onChange={set('vatRegDate')} /></Field>
        <Field label="Phone"><input className="form-control" value={c.phone} onChange={set('phone')} placeholder="07X XXX XXXX" /></Field>
        <Field label="Email"><input className="form-control" value={c.email} onChange={set('email')} /></Field>
        <Field label="Business type *"><select className="form-select" value={c.businessType} onChange={set('businessType')}>{BUSINESS_TYPES.map((b) => <option key={b}>{b}</option>)}</select></Field>
        <Field label="Industry / nature of business" col="col-md-6"><input className="form-control" value={c.industry} onChange={set('industry')} /></Field>
        <Field label="Assigned staff" col="col-md-6"><select className="form-select" value={c.assignedStaffId} onChange={set('assignedStaffId')}><option value="">— none —</option>{staff.filter((s) => s.active !== false).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Business address" col="col-12"><input className="form-control" value={c.address} onChange={set('address')} /></Field>
      </div></div>
      <div className="panel mb-3"><div className="ph">Taxable period (configurable per customer)</div><div className="pb row g-3">
        <Field label="Period type *"><select className="form-select" value={c.taxPeriodType} onChange={set('taxPeriodType')}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option></select></Field>
        {c.taxPeriodType === 'quarterly' && <Field label="Quarter cycle *" hint="Which months the customer's quarters end in"><select className="form-select" value={c.quarterCycle} onChange={set('quarterCycle')}>{Object.entries(CYCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>}
        <Field label="Customer notes" col="col-12"><textarea className="form-control" rows={2} value={c.notes} onChange={set('notes')} /></Field>
      </div></div>
      <ErrorNote error={err} />
      <button className="btn btn-accent" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Register customer'}</button>
    </form>
  );
}
