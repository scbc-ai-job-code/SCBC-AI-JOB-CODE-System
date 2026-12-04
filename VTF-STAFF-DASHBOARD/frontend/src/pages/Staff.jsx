import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import useAsync from '../hooks/useAsync';
import { ErrorNote, Field, Loading, PageHeader } from '../components/ui';
import { fmtDate } from '../utils/format';

const EMPTY = { name: '', email: '', phone: '', active: true };
export default function Staff() {
  const { loadStaff, setActorId, toast, actorId } = useApp();
  const { data, loading, error, reload } = useAsync(() => api('listStaff'), []);
  const act = useAsync(async () => { const l = (await api('listStaff')).staff; return Object.fromEntries(await Promise.all(l.map(async (s) => [s.id, await api('staffActivity', { id: s.id })]))); }, []);
  const [form, setForm] = useState(null); const [editId, setEditId] = useState(null); const [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try { const r = await api('saveStaff', { id: editId, staff: form }); toast('Staff saved'); if (!actorId) setActorId(r.id); setForm(null); setEditId(null); await loadStaff(); reload(); act.reload(); } catch (x) { setErr(x.message); }
  };
  const toggle = async (s) => { try { await api('saveStaff', { id: s.id, staff: { ...s, active: s.active === false } }); await loadStaff(); reload(); } catch (x) { setErr(x.message); } };
  return (
    <div className="page">
      <PageHeader title="Staff" sub="Staff members are used to attribute work (no logins). Deactivate people who have left."><button className="btn btn-accent btn-sm" onClick={() => { setForm({ ...EMPTY }); setEditId(null); }}>Add staff</button></PageHeader>
      <ErrorNote error={error || err} />
      {form && <form className="panel mb-3" onSubmit={save}><div className="ph">{editId ? 'Edit staff' : 'New staff member'}</div><div className="pb row g-3">
        <Field label="Name *" col="col-md-4"><input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Email" col="col-md-3"><input className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Phone" col="col-md-3"><input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <div className="col-md-2 d-flex align-items-end gap-2"><button className="btn btn-accent">Save</button><button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Cancel</button></div></div></form>}
      <div className="panel">{loading && !data ? <Loading /> : (
        <div className="tscroll"><table className="dt"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Status</th><th className="r">Filings</th><th className="r">Completed</th><th className="r">Pending</th><th></th></tr></thead><tbody>
          {data?.staff.map((s) => { const a = act.data?.[s.id]; return (<tr key={s.id}><td>{s.name}</td><td>{s.email || '—'}</td><td>{s.phone || '—'}</td><td>{fmtDate(s.dateJoined)}</td><td><span className={`sbadge ${s.active === false ? 's-muted' : 's-green'}`}>{s.active === false ? 'Inactive' : 'Active'}</span></td>
            <td className="r num">{a ? a.filings.length : '…'}</td><td className="r num">{a?.completed ?? '…'}</td><td className="r num">{a?.pending ?? '…'}</td>
            <td className="r text-nowrap"><button className="btn btn-ghost btn-sm me-1" onClick={() => { setForm({ name: s.name, email: s.email, phone: s.phone, active: s.active !== false }); setEditId(s.id); }}>Edit</button><button className="btn btn-ghost btn-sm" onClick={() => toggle(s)}>{s.active === false ? 'Activate' : 'Deactivate'}</button></td></tr>); })}
        </tbody></table></div>)}</div>
      <p className="text-secondary mt-2" style={{ fontSize: 12 }}>Assign customers to a staff member from the customer’s edit form. See each person’s work under <Link to="/filings">All filings</Link> (filter by staff).</p>
    </div>
  );
}
