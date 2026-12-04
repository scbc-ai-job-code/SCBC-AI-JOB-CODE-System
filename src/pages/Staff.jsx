import { useEffect, useState } from 'react';
import { collection, onSnapshot, updateDoc, doc } from 'firebase/firestore';
import { db, createStaff } from '../firebase.js';

export default function Staff({ user }) {
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', role: 'staff' });
  const [msg, setMsg] = useState('');

  useEffect(() => onSnapshot(collection(db, 'users'), (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function add(e) {
    e.preventDefault();
    setMsg('Creating account...');
    try {
      await createStaff(form);
      setMsg(`Account created. A password setup email was sent to ${form.email}.`);
      setForm({ name: '', email: '', role: 'staff' });
    } catch (err) {
      setMsg(err.code === 'auth/email-already-in-use' ? 'That email already has an account.' : 'Could not create the account.');
    }
  }

  return (
    <div className="wrap">
      <h2>Staff accounts</h2>
      <form className="card fields" onSubmit={add}>
        <label>Name<input required value={form.name} onChange={set('name')} /></label>
        <label>Email<input required type="email" value={form.email} onChange={set('email')} /></label>
        <label>Role<select value={form.role} onChange={set('role')}><option value="staff">Staff</option><option value="admin">Admin</option></select></label>
        <div className="row"><button className="gold">Add account</button></div>
      </form>
      <p role="status">{msg}</p>
      <div className="table"><table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th></tr></thead>
        <tbody>{list.map((u) => (
          <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td>
            <td>{u.id === user.uid ? 'You' : <button onClick={() => updateDoc(doc(db, 'users', u.id), { active: !u.active })}>{u.active ? 'Disable' : 'Enable'}</button>}</td></tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}
