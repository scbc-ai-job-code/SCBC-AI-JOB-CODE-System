import { useEffect, useState } from 'react';
import { collection, addDoc, doc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase.js';
import Wizard from './Wizard.jsx';

export default function Registrations({ user, id }) {
  return id ? <One key={id} user={user} id={id} /> : <List user={user} />;
}

function List({ user }) {
  const [list, setList] = useState([]);
  const [msg, setMsg] = useState('');
  useEffect(() => onSnapshot(collection(db, 'applications'),
    (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => setMsg('Could not load applications.')), []);

  async function start() {
    try {
      const made = await addDoc(collection(db, 'applications'), {
        status: 'Draft', company: {}, directors: [], shareholders: [], secretaries: [], beneficial_owners: [],
        documents: [], createdBy: user.name, createdAt: serverTimestamp(),
      });
      window.location.hash = `/crp/${made.id}`;
    } catch {
      setMsg('Could not create an application.');
    }
  }

  return (
    <div className="wrap">
      <div className="row between"><h2>Company registrations</h2><button className="gold" onClick={start}>New registration</button></div>
      <p role="status">{msg}</p>
      <div className="table"><table>
        <thead><tr><th>Company name</th><th>Applicant</th><th>Status</th><th>Created by</th><th></th></tr></thead>
        <tbody>
          {list.map((a) => (
            <tr key={a.id}><td>{a.company?.proposed_name_1 || 'Unnamed company'}</td><td>{a.company?.applicant_name || '-'}</td>
              <td>{a.status}</td><td>{a.createdBy}</td><td><a className="btn" href={`#/crp/${a.id}`}>Open</a></td></tr>
          ))}
          {!list.length && <tr><td colSpan="5">No applications yet.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}

function One({ user, id }) {
  const [app, setApp] = useState(undefined);
  useEffect(() => onSnapshot(doc(db, 'applications', id),
    (s) => setApp(s.exists() ? { id: s.id, ...s.data() } : null),
    () => setApp(null)), [id]);
  if (app === undefined) return <p className="center">Loading...</p>;
  if (app === null) return <p className="center">Application not found.</p>;
  return <Wizard app={app} user={user} />;
}
