import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Paperclip, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { ErrorNote, Field, Loading, PageHeader } from '../components/ui';
import CustomerForm from '../components/CustomerForm';
import CalcPanels from '../components/CalcPanels';
import { DOC_CATEGORIES, MONTHS, fmtDate, money, todayISO, uid } from '../utils/format';
import { downloadDoc, isValidFilingId, previewDoc, uploadFiles } from '../utils/files';

const STEPS = ['Customer', 'Tax period', 'Sales', 'Purchases', 'VAT calculation', 'Documents & submit'];
const newSale = () => ({ lineId: uid(), entryType: 'invoice', invoiceNo: '', date: '', party: '', partyTin: '', description: '', supplyCategory: 'standard', amount: '', amountBasis: 'exclusive', vatRate: '', invoiceVatAmount: '' });
const newPurchase = () => ({ lineId: uid(), entryType: 'invoice', kind: 'local', invoiceNo: '', date: '', party: '', partyTin: '', description: '', category: '', amount: '', amountBasis: 'exclusive', vatRate: '', invoiceVatAmount: '', eligibleInputVat: '' });
const EDITABLE = ['draft', 'in_progress', 'correction_required'];

function Attach({ filingId, editable, lineId, category, count, onDone }) {
  const { toast } = useApp();
  const ref = useRef();
  const enabled = editable && isValidFilingId(filingId);
  const go = async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    if (!enabled) return;
    try { await uploadFiles(files, { filingId, category, lineId }); toast(`${files.length} file(s) attached`); await onDone(); } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <>
      <input ref={ref} type="file" hidden multiple accept=".pdf,.jpg,.jpeg,.png" disabled={!enabled} onChange={go} />
      <button type="button" className="btn btn-ghost btn-sm" disabled={!enabled} onClick={() => ref.current.click()} title="Attach supporting document"><Paperclip size={13} /> {count || ''}</button>
    </>
  );
}

export default function FilingWizard() {
  const { id: routeId } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { staff, actor, toast } = useApp();
  const [step, setStep] = useState(routeId ? 2 : 0);
  const [filingId, setFilingId] = useState(routeId || '');
  const [filing, setFiling] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [custQ, setCustQ] = useState('');
  const [custList, setCustList] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [per, setPer] = useState({ periodType: sp.get('periodType') || 'monthly', year: +sp.get('year') || (new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear()), period: +sp.get('period') || new Date().getMonth() || 12 });
  const [info, setInfo] = useState(null);
  const [staffId, setStaffId] = useState('');
  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [meta, setMeta] = useState({ adjustments: [], apportionmentPercent: 100, nilReturn: false, notes: '', preparationDate: todayISO() });
  const [calc, setCalc] = useState(null);
  const [docs, setDocs] = useState([]);
  const [cat, setCat] = useState('other');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!routeId);
  const seq = useRef(0);
  const activeFilingId = routeId === undefined ? filingId : routeId;
  const hasFilingId = isValidFilingId(activeFilingId);
  const editable = !filing || EDITABLE.includes(filing.status);

  const hydrate = (r) => {
    setFiling(r.filing); setSales(r.sales.map((l) => ({ ...l, vatRate: l.vatRate ?? '', invoiceVatAmount: l.invoiceVatAmount ?? '' })));
    setPurchases(r.purchases.map((l) => ({ ...l, vatRate: l.vatRate ?? '', invoiceVatAmount: l.invoiceVatAmount ?? '' })));
    setMeta({ adjustments: r.filing.adjustments || [], apportionmentPercent: r.filing.apportionmentPercent ?? 100, nilReturn: !!r.filing.nilReturn, notes: r.filing.notes || '', preparationDate: r.filing.preparationDate });
    setStaffId(r.filing.assignedStaffId); setCalc(r.calc); setDocs(r.documents);
  };
  useEffect(() => {
    const id = isValidFilingId(routeId) ? routeId.trim() : '';
    setFilingId(id);
    if (!id) {
      if (routeId) setErr('Invalid filing ID.');
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setErr('');
    api('getFiling', { id }).then((r) => {
      if (!active) return;
      hydrate(r);
      setCustomer({ id: r.filing.customerId, name: r.filing.customerName, tin: r.filing.tin });
      setStep(+sp.get('step') || 2);
    }).catch((e) => {
      if (active) setErr(e.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [routeId, sp]);
  useEffect(() => { const c = sp.get('customerId'); if (c && !routeId) api('getCustomer', { id: c }).then((r) => { setCustomer(r.customer); setPer((p) => ({ ...p, periodType: sp.get('periodType') || r.customer.taxPeriodType })); setStep(sp.get('year') ? 1 : 0); }).catch(() => {}); /* eslint-disable-next-line */ }, []);
  useEffect(() => { if (staff.length && !staffId && actor) setStaffId(actor.id); }, [staff, actor, staffId]);

  // customer search
  useEffect(() => { const t = setTimeout(() => api('listCustomers', { search: custQ, pageSize: 8 }).then((r) => setCustList(r.customers)).catch(() => {}), 300); return () => clearTimeout(t); }, [custQ]);
  // period preview
  useEffect(() => { if (!customer || hasFilingId) return; api('periodInfo', { customerId: customer.id, ...per, quarterCycle: customer.quarterCycle }).then(setInfo).catch((e) => { setInfo(null); setErr(e.message); }); }, [customer, per.periodType, per.year, per.period, activeFilingId]);
  // live server-side calculation
  useEffect(() => {
    if (!filing) return undefined;
    const n = ++seq.current;
    const t = setTimeout(() => api('calculate', { periodStart: filing.periodStart, periodEnd: filing.periodEnd, sales, purchases, adjustments: meta.adjustments, apportionmentPercent: meta.apportionmentPercent, nilReturn: meta.nilReturn })
      .then((r) => n === seq.current && setCalc(r)).catch(() => {}), 450);
    return () => clearTimeout(t);
  }, [filing, sales, purchases, meta.adjustments, meta.apportionmentPercent, meta.nilReturn]);

  const create = async () => {
    setErr(''); setBusy(true);
    try {
      const r = await api('createFiling', { customerId: customer.id, ...per, assignedStaffId: staffId });
      if (!isValidFilingId(r.id)) throw new Error('The filing was created but the backend returned an invalid filing ID.');
      setFilingId(r.id.trim());
      toast(`Filing ${r.reference} created`); nav(`/filings/${r.id}/edit?step=2`, { replace: true });
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const save = async (asDraft) => {
    if (!hasFilingId) { setErr('Create or open a filing before saving.'); return false; }
    setErr(''); setBusy(true);
    try {
      const r = await api('saveFiling', { filingId: activeFilingId.trim(), asDraft, filing: { ...meta, assignedStaffId: staffId }, sales, purchases });
      setCalc(r.calc); setFiling((f) => ({ ...f, status: r.status })); toast(asDraft ? 'Draft saved' : 'Saved'); return true;
    } catch (e) { setErr(e.message); return false; } finally { setBusy(false); }
  };
  const go = async (n) => { if (hasFilingId && editable && step >= 2 && !(await save(false))) return; setStep(n); };
  const submit = async () => {
    if (!hasFilingId) { setErr('Create or open a filing before submitting.'); return; }
    if (!(await save(false))) return;
    try { await api('setStatus', { filingId: activeFilingId.trim(), to: filing.status === 'correction_required' ? 'resubmitted' : 'ready_for_review', note: '' }); toast('Submitted for review'); nav(`/filings/${activeFilingId}`); } catch (e) { setErr(e.message); }
  };
  const upd = (setter) => (i, k, v) => setter((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const updS = upd(setSales), updP = upd(setPurchases);
  const docCount = (lineId) => docs.filter((d) => d.lineId === lineId).length;
  const refreshDocs = async () => {
    if (!hasFilingId) return;
    try {
      const r = await api('getFiling', { id: activeFilingId.trim() });
      setDocs(r.documents);
    } catch (e) { setErr(e.message); }
  };

  const lineFields = (l, i, on, kind) => (
    <div className={`line ${kind === 'p' ? 'p' : ''}`} key={l.lineId}>
      <div className="row g-2">
        <div className="col-md-2"><label className="form-label">Entry</label><select className="form-select form-select-sm" value={l.entryType} onChange={(e) => on(i, 'entryType', e.target.value)}><option value="invoice">Invoice</option><option value="creditNote">Credit note</option><option value="debitNote">Debit note</option></select></div>
        {kind === 'p' && <div className="col-md-2"><label className="form-label">Source</label><select className="form-select form-select-sm" value={l.kind} onChange={(e) => on(i, 'kind', e.target.value)}><option value="local">Local</option><option value="import">Import</option></select></div>}
        <div className="col-md-2"><label className="form-label">{kind === 'p' ? 'Tax invoice no.' : 'Invoice no.'}</label><input className="form-control form-control-sm" value={l.invoiceNo} onChange={(e) => on(i, 'invoiceNo', e.target.value)} /></div>
        <div className="col-md-2"><label className="form-label">Date</label><input type="date" className="form-control form-control-sm" value={l.date} min={filing?.periodStart} max={filing?.periodEnd} onChange={(e) => on(i, 'date', e.target.value)} /></div>
        <div className="col-md-3"><label className="form-label">{kind === 'p' ? 'Supplier' : 'Purchaser'}</label><input className="form-control form-control-sm" value={l.party} onChange={(e) => on(i, 'party', e.target.value)} /></div>
        <div className="col-md-2"><label className="form-label">{kind === 'p' ? 'Supplier TIN' : 'Purchaser TIN'}</label><input className="form-control form-control-sm" value={l.partyTin} onChange={(e) => on(i, 'partyTin', e.target.value)} /></div>
        <div className="col-md-3"><label className="form-label">Description</label><input className="form-control form-control-sm" value={l.description} onChange={(e) => on(i, 'description', e.target.value)} /></div>
        {kind === 's' ? <div className="col-md-2"><label className="form-label">Supply category</label><select className="form-select form-select-sm" value={l.supplyCategory} onChange={(e) => on(i, 'supplyCategory', e.target.value)}><option value="standard">Standard-rated</option><option value="zero">Zero-rated</option><option value="exempt">Exempt</option></select></div>
          : <div className="col-md-2"><label className="form-label">Category</label><input className="form-control form-control-sm" value={l.category} onChange={(e) => on(i, 'category', e.target.value)} /></div>}
        <div className="col-md-2"><label className="form-label">Amount (Rs.)</label><input type="number" min="0" step="0.01" className="form-control form-control-sm" value={l.amount} onChange={(e) => on(i, 'amount', e.target.value)} /></div>
        <div className="col-md-2"><label className="form-label">Amount is</label><select className="form-select form-select-sm" value={l.amountBasis} onChange={(e) => on(i, 'amountBasis', e.target.value)}><option value="exclusive">VAT-exclusive</option><option value="inclusive">VAT-inclusive</option></select></div>
        <div className="col-md-1"><label className="form-label">Rate %</label><input type="number" className="form-control form-control-sm" placeholder={String(calc?.totals.applicableRate ?? '')} value={l.vatRate} onChange={(e) => on(i, 'vatRate', e.target.value)} /></div>
        <div className="col-md-2"><label className="form-label">Invoice VAT (opt.)</label><input type="number" min="0" step="0.01" className="form-control form-control-sm" value={l.invoiceVatAmount} onChange={(e) => on(i, 'invoiceVatAmount', e.target.value)} /></div>
        {kind === 'p' && <div className="col-md-2"><label className="form-label" style={{ color: 'var(--gold)' }}>Eligible input VAT</label><input type="number" min="0" step="0.01" className="form-control form-control-sm" style={{ borderColor: 'var(--gold)' }} value={l.eligibleInputVat} onChange={(e) => on(i, 'eligibleInputVat', e.target.value)} /></div>}
        <div className="col d-flex gap-2 align-items-end flex-wrap">
          {(() => { const c = (kind === 's' ? calc?.lines.sales : calc?.lines.purchases)?.find((x) => x.lineId === l.lineId); return c ? (<>
            <div className="calc-ro">Taxable<b className="num">{money(c.taxable)}</b></div><div className="calc-ro">VAT<b className="num">{money(c.vat)}</b></div>
            {kind === 'p' && <div className="calc-ro">Non-creditable<b className="num">{money(c.nonCreditable)}</b></div>}<div className="calc-ro">Total<b className="num">{money(c.total)}</b></div></>) : null; })()}
          <Attach filingId={activeFilingId} editable={editable} lineId={l.lineId} category={kind === 's' ? 'sales_invoice' : l.kind === 'import' ? 'import_document' : 'purchase_invoice'} count={docCount(l.lineId)} onDone={refreshDocs} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => (kind === 's' ? setSales : setPurchases)((r) => r.filter((_, j) => j !== i))} disabled={!editable}><Trash2 size={13} /></button>
        </div>
      </div>
    </div>
  );

  const routeFilingMismatch = routeId !== undefined && (
    isValidFilingId(routeId) ? filingId.trim() !== routeId.trim() : Boolean(filingId)
  );
  if (loading || routeFilingMismatch) return <div className="page"><Loading /></div>;
  const lockedMsg = filing && !editable && <div className="alert alert-warning">This filing is “{filing.status.replace(/_/g, ' ')}” and cannot be edited. <Link to={`/filings/${activeFilingId}`}>Open filing</Link></div>;
  return (
    <div className="page">
      <PageHeader title={filing ? `Edit filing · ${filing.reference}` : 'New VAT filing'} sub={filing ? `${filing.customerName} · ${filing.periodLabel} · due ${fmtDate(filing.dueDate)}` : 'Guided preparation — calculations are performed and validated by the server'}>
        {hasFilingId && <Link to={`/filings/${activeFilingId}`} className="btn btn-ghost btn-sm">View summary</Link>}
        {hasFilingId && editable && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => save(true)}>Save draft</button>}
      </PageHeader>
      <div className="steps">{STEPS.map((s, i) => <button key={s} className={`${i === step ? 'on' : ''} ${i < step ? 'done' : ''}`} onClick={() => (i <= 1 && hasFilingId ? null : i >= 2 && !hasFilingId ? null : go(i))}><b>STEP {i + 1}</b>{s}</button>)}</div>
      {lockedMsg}
      <ErrorNote error={err} />

      {step === 0 && (
        <div className="panel"><div className="ph">Select customer</div><div className="pb">
          <input className="form-control mb-3" placeholder="Search by customer name or TIN…" value={custQ} onChange={(e) => setCustQ(e.target.value)} autoFocus />
          <div className="tscroll"><table className="dt"><tbody>{custList.map((c) => (<tr key={c.id} style={{ cursor: 'pointer', background: customer?.id === c.id ? '#1f3350' : undefined }} onClick={() => { setCustomer(c); setPer((p) => ({ ...p, periodType: c.taxPeriodType })); }}>
            <td>{c.name}</td><td className="num">{c.tin}</td><td>{c.vatNumber || '—'}</td><td>{c.phone}</td><td className="r">{customer?.id === c.id ? '✔ selected' : ''}</td></tr>))}</tbody></table></div>
          {customer && <div className="mt-3 p-3" style={{ border: '1px solid var(--teal)' }}><b>{customer.name}</b><div className="text-secondary">TIN {customer.tin} · VAT {customer.vatNumber || '—'} · {customer.phone || 'no phone'} · {customer.taxPeriodType === 'quarterly' ? 'quarterly' : 'monthly'} filer</div></div>}
          <div className="d-flex gap-2 mt-3"><button className="btn btn-ghost" onClick={() => setShowNew(!showNew)}>{showNew ? 'Hide' : 'Register a new customer here'}</button><button className="btn btn-accent ms-auto" disabled={!customer} onClick={() => setStep(1)}>Continue</button></div>
          {showNew && <div className="mt-3"><CustomerForm onSaved={(c) => { setCustomer(c); setPer((p) => ({ ...p, periodType: c.taxPeriodType })); setShowNew(false); api('getCustomer', { id: c.id }).then((r) => setCustomer(r.customer)); }} /></div>}
        </div></div>
      )}

      {step === 1 && customer && (
        <div className="panel"><div className="ph">Tax period details</div><div className="pb row g-3">
          <Field label="Customer"><input className="form-control" readOnly value={customer.name} /></Field><Field label="TIN"><input className="form-control" readOnly value={customer.tin} /></Field><Field label="VAT reg. no."><input className="form-control" readOnly value={customer.vatNumber || ''} /></Field>
          <Field label="Period type" col="col-md-2"><select className="form-select" value={per.periodType} onChange={(e) => setPer({ ...per, periodType: e.target.value, period: 1 })}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option></select></Field>
          <Field label="Year" col="col-md-2"><input type="number" className="form-control" value={per.year} onChange={(e) => setPer({ ...per, year: +e.target.value })} /></Field>
          <Field label={per.periodType === 'monthly' ? 'Month' : 'Quarter'} col="col-md-3"><select className="form-select" value={per.period} onChange={(e) => setPer({ ...per, period: +e.target.value })}>{per.periodType === 'monthly' ? MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>) : [1, 2, 3, 4].map((q) => <option key={q} value={q}>Quarter {q}</option>)}</select></Field>
          <Field label="Assigned staff" col="col-md-3"><select className="form-select" value={staffId} onChange={(e) => setStaffId(e.target.value)}>{staff.filter((s) => s.active !== false).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Period start"><input className="form-control" readOnly value={info ? fmtDate(info.start) : ''} /></Field><Field label="Period end"><input className="form-control" readOnly value={info ? fmtDate(info.end) : ''} /></Field>
          <Field label="Applicable VAT rate" hint="From Settings → tax rules (effective-dated)"><input className="form-control" readOnly value={info?.rate != null ? `${info.rate}%` : 'not configured'} /></Field>
          <Field label="Filing due date"><input className="form-control" readOnly value={info ? fmtDate(info.dueDate) : ''} /></Field><Field label="Preparation date"><input className="form-control" readOnly value={fmtDate(todayISO())} /></Field><Field label="Filing reference"><input className="form-control" readOnly value="Generated on creation" /></Field>
          {customer.taxPeriodType === 'quarterly' && per.periodType === 'monthly' && <div className="col-12"><div className="issue warn">This customer is registered as a quarterly filer — confirm the period type.</div></div>}
          {info?.rateWarning && <div className="col-12"><div className="issue warn">{info.rateWarning}</div></div>}
          {info?.existing && <div className="col-12"><div className="issue error">A filing already exists for this customer and period ({info.existing.reference}, {info.existing.status.replace(/_/g, ' ')}). <Link to={`/filings/${info.existing.id}`}>Open it</Link>{info.existing.status === 'completed' && ' — use “Create amendment” there to revise it.'}</div></div>}
          <div className="col-12 d-flex gap-2"><button className="btn btn-ghost" onClick={() => setStep(0)}>Back</button><button className="btn btn-accent ms-auto" disabled={busy || !info || !!info.existing || info.rate == null} onClick={create}>{busy ? 'Creating…' : 'Create filing & continue'}</button></div>
        </div></div>
      )}

      {filing && step === 2 && (
        <div><div className="d-flex justify-content-between align-items-center mb-2"><b>Sales entries</b><button className="btn btn-teal btn-sm" disabled={!editable} onClick={() => setSales([...sales, newSale()])}><Plus size={14} /> Add invoice</button></div>
          {!sales.length && <div className="panel"><div className="pb text-secondary">No sales entries yet. Add invoices, credit notes and debit notes — or tick “Nil return” on the calculation step if there were no transactions.</div></div>}
          {sales.map((l, i) => lineFields(l, i, updS, 's'))}
          <div className="d-flex gap-2 mt-3"><button className="btn btn-accent ms-auto" disabled={busy} onClick={() => go(3)}>Save & continue</button></div></div>
      )}
      {filing && step === 3 && (
        <div><div className="d-flex justify-content-between align-items-center mb-2"><b>Purchase entries</b><button className="btn btn-teal btn-sm" disabled={!editable} onClick={() => setPurchases([...purchases, newPurchase()])}><Plus size={14} /> Add purchase</button></div>
          <div className="issue warn">Only the “Eligible input VAT” you record is deducted. It is never assumed from the invoice VAT — check supporting documents and eligibility rules.</div>
          {['local', 'import'].map((k) => (<div key={k}><div className="text-secondary my-2" style={{ letterSpacing: '.12em', fontSize: 11 }}>{k === 'local' ? 'LOCAL PURCHASES' : 'IMPORT PURCHASES'}</div>
            {purchases.map((l, i) => (l.kind === k ? lineFields(l, i, updP, 'p') : null))}</div>))}
          <div className="d-flex gap-2 mt-3"><button className="btn btn-ghost" onClick={() => go(2)}>Back</button><button className="btn btn-accent ms-auto" disabled={busy} onClick={() => go(4)}>Save & continue</button></div></div>
      )}
      {filing && step === 4 && (
        <div>
          <CalcPanels calc={calc} />
          <div className="panel mt-3"><div className="ph">Adjustments & options <button className="btn btn-teal btn-sm" disabled={!editable} onClick={() => setMeta({ ...meta, adjustments: [...meta.adjustments, { description: '', direction: 'increase', amount: '' }] })}><Plus size={13} /> Adjustment</button></div><div className="pb">
            {meta.adjustments.map((a, i) => (<div className="row g-2 mb-2" key={i}>
              <div className="col-md-6"><input className="form-control form-control-sm" placeholder="Description (e.g. bad-debt relief)" value={a.description} onChange={(e) => setMeta({ ...meta, adjustments: meta.adjustments.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} /></div>
              <div className="col-md-2"><select className="form-select form-select-sm" value={a.direction} onChange={(e) => setMeta({ ...meta, adjustments: meta.adjustments.map((x, j) => (j === i ? { ...x, direction: e.target.value } : x)) })}><option value="increase">Increase VAT</option><option value="decrease">Decrease VAT</option></select></div>
              <div className="col-md-3"><input type="number" min="0" step="0.01" className="form-control form-control-sm" value={a.amount} onChange={(e) => setMeta({ ...meta, adjustments: meta.adjustments.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)) })} /></div>
              <div className="col-md-1"><button className="btn btn-ghost btn-sm" onClick={() => setMeta({ ...meta, adjustments: meta.adjustments.filter((_, j) => j !== i) })}><Trash2 size={13} /></button></div></div>))}
            <div className="row g-3 mt-1"><Field label="Input VAT apportionment %" col="col-md-3" hint="100 = fully attributable to taxable supplies"><input type="number" min="0" max="100" className="form-control" value={meta.apportionmentPercent} onChange={(e) => setMeta({ ...meta, apportionmentPercent: e.target.value })} /></Field>
              <Field label="Nil return" col="col-md-3"><div className="form-check mt-2"><input id="nil" type="checkbox" className="form-check-input" checked={meta.nilReturn} onChange={(e) => setMeta({ ...meta, nilReturn: e.target.checked })} /><label htmlFor="nil" className="form-check-label">No transactions this period</label></div></Field>
              <Field label="Preparation notes" col="col-md-6"><input className="form-control" value={meta.notes} onChange={(e) => setMeta({ ...meta, notes: e.target.value })} /></Field></div>
          </div></div>
          <div className="d-flex gap-2 mt-3"><button className="btn btn-ghost" onClick={() => go(3)}>Back</button><button className="btn btn-accent ms-auto" disabled={busy} onClick={() => go(5)}>Save & continue</button></div>
        </div>
      )}
      {filing && step === 5 && (
        <div className="row g-3">
          <div className="col-lg-7"><div className="panel"><div className="ph">Supporting documents</div><div className="pb">
            <div className="row g-2 mb-3"><div className="col-md-5"><select className="form-select" value={cat} onChange={(e) => setCat(e.target.value)}>{Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              <div className="col-md-7"><input type="file" multiple className="form-control" accept=".pdf,.jpg,.jpeg,.png" disabled={!hasFilingId || !editable} onChange={async (e) => { const fl = [...e.target.files]; e.target.value = ''; try { await uploadFiles(fl, { filingId: activeFilingId, category: cat }); toast('Uploaded'); await refreshDocs(); } catch (x) { setErr(x.message); } }} /></div></div>
            <small className="text-secondary">PDF, JPG, JPEG, PNG · maximum size follows the configured upload limit · stored privately, accessed through the backend.</small>
            <table className="dt mt-2"><tbody>{docs.map((d) => (<tr key={d.id}><td>{d.fileName}<div className="text-secondary" style={{ fontSize: 11 }}>{DOC_CATEGORIES[d.category]} · {fmtDate(d.createdAt)} · {d.uploadedByName}</div></td>
              <td className="r text-nowrap"><button className="btn btn-ghost btn-sm me-1" onClick={() => previewDoc(d.id).catch((x) => setErr(x.message))}>Preview</button><button className="btn btn-ghost btn-sm me-1" onClick={() => downloadDoc(d.id)}>Download</button>
                <button className="btn btn-ghost btn-sm" disabled={!editable || !hasFilingId} onClick={async () => { if (confirm(`Delete ${d.fileName}?`)) { try { await api('deleteDocument', { id: d.id }); await refreshDocs(); } catch (x) { setErr(x.message); } } }}><Trash2 size={13} /></button></td></tr>))}
              {!docs.length && <tr><td className="text-secondary">No documents yet.</td></tr>}</tbody></table>
          </div></div></div>
          <div className="col-lg-5"><div className="panel"><div className="ph">Submit for internal review</div><div className="pb">
            <p className="text-secondary">Net VAT position: <b className="text-white num">{money(calc?.totals.netVat)}</b></p>
            {calc?.issues.filter((i) => i.severity === 'error').map((i, k) => <div key={k} className="issue error">{i.message}</div>)}
            <p className="text-secondary" style={{ fontSize: 12 }}>This marks the filing internally ready for an administrator’s review. It does not file anything with the IRD.</p>
            <div className="d-flex gap-2"><button className="btn btn-ghost" onClick={() => go(4)}>Back</button><button className="btn btn-accent ms-auto" disabled={busy || !editable || calc?.hasErrors} onClick={submit}>{filing.status === 'correction_required' ? 'Resubmit for review' : 'Mark ready for review'}</button></div>
          </div></div></div>
        </div>
      )}
    </div>
  );
}
