import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { Empty, ErrorNote, Field, Loading, PageHeader, StatusBadge } from '../components/ui';
import CalcPanels from '../components/CalcPanels';
import { DOC_CATEGORIES, fmtDate, fmtDateTime, money, todayISO } from '../utils/format';
import { downloadDoc, isValidFilingId, previewDoc } from '../utils/files';

export default function FilingDetail() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const { toast } = useApp();
  const { data, loading, error, reload } = useAsync(() => (
    isValidFilingId(id) ? api('getFiling', { id: id.trim() }) : Promise.reject(new Error('Invalid filing ID.'))
  ), [id]);
  const [tab, setTab] = useState(loc.pathname.endsWith('/review') ? 'review' : 'summary');
  const [panel, setPanel] = useState(null);
  const [note, setNote] = useState('');
  const [ird, setIrd] = useState({ date: todayISO(), ref: '' });
  const [err, setErr] = useState('');
  if (loading && !data) return <div className="page"><Loading /></div>;
  if (error) return <div className="page"><ErrorNote error={error} /></div>;
  const { filing: f, sales, purchases, calc, documents, history, revisions } = data;
  const run = async (fn, msg) => { setErr(''); try { await fn(); toast(msg); setPanel(null); setNote(''); reload(); } catch (e) { setErr(e.message); } };
  const move = (to, msg) => run(() => api('setStatus', { filingId: id, to, note }), msg);
  const S = f.status;
  return (
    <div className="page">
      <PageHeader title={`${f.reference} · ${f.periodLabel}`} sub={<><Link to={`/customers/${f.customerId}`}>{f.customerName}</Link> · TIN {f.tin} · VAT {f.vatNumber || '—'} · due {fmtDate(f.dueDate)}</>}>
        <StatusBadge status={S} />
        {['draft', 'in_progress', 'correction_required'].includes(S) && <Link to={`/filings/${id}/edit`} className="btn btn-accent btn-sm">Edit filing</Link>}
      </PageHeader>
      <div className="d-flex gap-3 flex-wrap mb-3 text-secondary" style={{ fontSize: 12 }}>
        <span>Staff: <b className="text-white">{f.assignedStaffName}</b></span>
        <span>{S === 'completed' || S === 'amended' ? <span className="sbadge s-green">Internally completed {fmtDate(f.completedAt)}</span> : <span className="sbadge s-muted">Not internally completed</span>}</span>
        <span>{f.irdSubmitted ? <span className="sbadge s-teal">Recorded as submitted to IRD {fmtDate(f.irdSubmissionDate)}{f.irdReference ? ` · ${f.irdReference}` : ''}</span> : <span className="sbadge s-muted">Not recorded as submitted to IRD</span>}</span>
        {f.isAmendment && <span className="sbadge s-amber">Amendment rev {f.revision} of <Link to={`/filings/${f.amendmentOf}`}>original</Link>: {f.amendmentReason}</span>}
        {revisions.length > 1 && <span>Revisions: {revisions.map((r) => <Link key={r.id} className="me-2" to={`/filings/${r.id}`}>{r.revision === 0 ? 'Original' : `Rev ${r.revision}`}</Link>)}</span>}
      </div>
      {S === 'correction_required' && f.reviewNote && <div className="alert alert-danger py-2">Correction requested: {f.reviewNote}</div>}
      <div className="tabs">{[['summary', 'VAT calculation summary'], ['invoices', `Invoices (${sales.length + purchases.length})`], ['documents', `Documents (${documents.length})`], ['history', 'Status history'], ['review', 'Review & actions']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

      {tab === 'summary' && <CalcPanels calc={calc} />}
      {tab === 'invoices' && (<>
        {[['Sales', sales, 's'], ['Purchases', purchases, 'p']].map(([t, rows, k]) => (
          <div className="panel mb-3" key={t}><div className="ph">{t}</div>{!rows.length ? <Empty>None.</Empty> : <div className="tscroll"><table className="dt"><thead><tr><th>Invoice</th><th>Date</th><th>{k === 's' ? 'Purchaser' : 'Supplier'}</th><th>{k === 's' ? 'Supply' : 'Source'}</th><th className="r">Taxable</th><th className="r">VAT</th>{k === 'p' && <th className="r">Eligible</th>}<th className="r">Total</th></tr></thead><tbody>
            {rows.map((r) => (<tr key={r.id}><td>{r.invoiceNo || '—'}{r.entryType !== 'invoice' && <span className="sbadge s-amber ms-1">{r.entryType === 'creditNote' ? 'Credit note' : 'Debit note'}</span>}</td><td>{fmtDate(r.date)}</td><td>{r.party}<div className="text-secondary" style={{ fontSize: 11 }}>{r.partyTin}</div></td><td>{k === 's' ? r.supplyCategory : r.kind}</td>
              <td className="r num">{money(r.computed?.taxable)}</td><td className="r num">{money(r.computed?.vat)}</td>{k === 'p' && <td className="r num">{money(r.computed?.eligible)}</td>}<td className="r num">{money(r.computed?.total)}</td></tr>))}
          </tbody></table></div>}</div>))}</>)}
      {tab === 'documents' && <div className="panel">{!documents.length ? <Empty>No documents.</Empty> : <table className="dt"><tbody>{documents.map((d) => (<tr key={d.id}><td>{d.fileName}<div className="text-secondary" style={{ fontSize: 11 }}>{DOC_CATEGORIES[d.category]} · {fmtDateTime(d.createdAt)} · {d.uploadedByName}</div></td><td className="r text-nowrap"><button className="btn btn-ghost btn-sm me-1" onClick={() => previewDoc(d.id)}>Preview</button><button className="btn btn-ghost btn-sm" onClick={() => downloadDoc(d.id)}>Download</button></td></tr>))}</tbody></table>}</div>}
      {tab === 'history' && <div className="panel"><table className="dt"><thead><tr><th>When</th><th>From → To</th><th>By</th><th>Note</th></tr></thead><tbody>{history.map((h) => (<tr key={h.id}><td>{fmtDateTime(h.at)}</td><td>{h.from ? <StatusBadge status={h.from} /> : '—'} → <StatusBadge status={h.to} /></td><td>{h.byName}</td><td>{h.note}</td></tr>))}</tbody></table></div>}
      {tab === 'review' && (
        <div className="panel"><div className="ph">Review & workflow actions</div><div className="pb">
          <ErrorNote error={err} />
          <div className="d-flex gap-2 flex-wrap mb-3">
            {['draft', 'in_progress'].includes(S) && <button className="btn btn-accent" onClick={() => move('ready_for_review', 'Submitted for review')}>Mark ready for review</button>}
            {S === 'correction_required' && <button className="btn btn-accent" onClick={() => move('resubmitted', 'Resubmitted')}>Resubmit for review</button>}
            {['ready_for_review', 'resubmitted'].includes(S) && <button className="btn btn-teal" onClick={() => move('under_review', 'Review started')}>Start review</button>}
            {S === 'under_review' && <button className="btn btn-teal" onClick={() => setPanel('approve')}>Approve — mark internally completed</button>}
            {['ready_for_review', 'under_review', 'resubmitted'].includes(S) && <button className="btn btn-ghost" onClick={() => setPanel('correct')}>Request correction</button>}
            {S === 'completed' && <button className="btn btn-ghost" onClick={() => setPanel('amend')}>Create amendment</button>}
            {S === 'completed' && !f.irdSubmitted && <button className="btn btn-ghost" onClick={() => setPanel('ird')}>Record IRD submission</button>}
          </div>
          {S === 'completed' && <div className="text-secondary mb-2" style={{ fontSize: 12 }}>Completed filings are locked. Changes must go through an amendment, which creates a new traceable revision.</div>}
          {calc.needsAdminReview && <div className="issue warn">Flagged for administrator verification — see the calculation summary.</div>}
          {panel === 'approve' && <div className="mt-2"><Field label="Review note (optional)" col="col-md-8"><input className="form-control" value={note} onChange={(e) => setNote(e.target.value)} /></Field><button className="btn btn-teal mt-2" onClick={() => move('completed', 'Filing completed')}>Confirm approval</button></div>}
          {panel === 'correct' && <div className="mt-2"><Field label="What must be corrected? *" col="col-md-8"><textarea className="form-control" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field><button className="btn btn-accent mt-2" onClick={() => move('correction_required', 'Correction requested')}>Send back to staff</button></div>}
          {panel === 'amend' && <div className="mt-2"><Field label="Reason for amendment *" col="col-md-8"><textarea className="form-control" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field><button className="btn btn-accent mt-2" onClick={() => run(async () => { const r = await api('createAmendment', { filingId: id, reason: note }); nav(`/filings/${r.id}/edit`); }, 'Amendment created')}>Create revision</button></div>}
          {panel === 'ird' && <div className="row g-2 mt-2"><Field label="Date submitted on IRD portal" col="col-md-3"><input type="date" className="form-control" value={ird.date} onChange={(e) => setIrd({ ...ird, date: e.target.value })} /></Field><Field label="IRD acknowledgement ref (optional)" col="col-md-5"><input className="form-control" value={ird.ref} onChange={(e) => setIrd({ ...ird, ref: e.target.value })} /></Field>
            <div className="col-md-4 d-flex align-items-end"><button className="btn btn-teal" onClick={() => run(() => api('recordIrdSubmission', { filingId: id, date: ird.date, irdReference: ird.ref }), 'Recorded')}>Save record</button></div>
            <div className="col-12 text-secondary" style={{ fontSize: 12 }}>This only records that staff filed it on the IRD portal. This system does not file returns with the IRD.</div></div>}
        </div></div>
      )}
    </div>
  );
}
