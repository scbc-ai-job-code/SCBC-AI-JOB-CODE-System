import { useEffect, useState } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase.js';
import jobs from '../data/jobCodes.json';

const EMPTY = { name: '', idNo: '', phone: '', email: '', address: '', jobCode: '', status: 'New' };
const STATUSES = ['New', 'In progress', 'Waiting for documents', 'Completed'];

export default function Clients({ user }) {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => onSnapshot(collection(db, 'clients'),
    (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => setMsg('Could not load clients.')), []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const clear = () => { setForm(EMPTY); setEditing(null); };

  async function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, form[k] || '']));
    Object.assign(data, { updatedBy: user.name, updatedAt: serverTimestamp() });
    try {
      if (editing) await updateDoc(doc(db, 'clients', editing), data);
      else await addDoc(collection(db, 'clients'), data);
      clear();
      setMsg('Client saved.');
    } catch {
      setMsg('Could not save the client.');
    }
  }

  const shown = list.filter((c) => `${c.name} ${c.idNo} ${c.jobCode}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="wrap">
      <h2>Clients</h2>
      <form className="card fields" onSubmit={save}>
        <label>Client name<input required value={form.name} onChange={set('name')} /></label>
        <label>NIC / Company reg. no<input required value={form.idNo} onChange={set('idNo')} /></label>
        <label>Phone<input required type="tel" value={form.phone} onChange={set('phone')} /></label>
        <label>Email<input type="email" value={form.email} onChange={set('email')} /></label>
        <label>Address<input value={form.address} onChange={set('address')} /></label>
        <label>Job code<select required value={form.jobCode} onChange={set('jobCode')}>
          <option value="">Choose</option>
          {jobs.map((j) => <option key={j.code} value={j.code}>{j.code} - {j.name}</option>)}
        </select></label>
        <label>Status<select value={form.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <div className="row">
          <button className="gold">{editing ? 'Update client' : 'Add client'}</button>
          {editing && <button type="button" onClick={clear}>Cancel</button>}
        </div>
      </form>
      <p role="status">{msg}</p>
      <input type="search" placeholder="Search name, NIC or job code" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="table"><table>
        <thead><tr><th>Name</th><th>NIC / Reg. no</th><th>Phone</th><th>Job code</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {shown.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td><td>{c.idNo}</td><td>{c.phone}</td>
              <td><a href={`#/jobs/${c.jobCode}`}>{c.jobCode}</a></td><td>{c.status}</td>
              <td className="row">
                <button onClick={() => { setForm({ ...EMPTY, ...c }); setEditing(c.id); window.scrollTo(0, 0); }}>Edit</button>
                {user.role === 'admin' && <button onClick={() => window.confirm(`Delete ${c.name}?`) && deleteDoc(doc(db, 'clients', c.id))}>Delete</button>}
              </td>
            </tr>
          ))}
          {!shown.length && <tr><td colSpan="6">No clients found.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
