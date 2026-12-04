import { useState } from 'react';
import { doc, updateDoc, arrayUnion, arrayRemove, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase.js';
import crp from '../data/crp.json';
import Fields from './Fields.jsx';
import { validate, problemsFor } from '../validate.js';

const STEPS = ['Company', 'Directors', 'Stakeholders', 'Company secretary', 'Beneficial ownership', 'Registered office', 'Documents', 'Review'];
const STAFF_STATUSES = ['Submitted', 'Under Review', 'Action Required', 'Documents Pending', 'Submitted to DRC / e-ROC', 'Resubmission Required'];
const ADMIN_STATUSES = [...STAFF_STATUSES, 'Officially Approved', 'Completed', 'Rejected'];
const LOCKED = ['Officially Approved', 'Completed', 'Rejected'];

export default function Wizard({ app, user }) {
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState('');
  const locked = LOCKED.includes(app.status) && user.role !== 'admin';

  async function save(patch, done = 'Saved.') {
    try {
      await updateDoc(doc(db, 'applications', app.id), { ...patch, updatedBy: user.name, updatedAt: serverTimestamp() });
      setMsg(done);
      return true;
    } catch {
      setMsg('Could not save. Check your access.');
      return false;
    }
  }
  const go = (n) => { setStep(n); setMsg(''); };
  const person = step >= 1 && step <= 4 ? crp.people[step - 1] : null;

  return (
    <div className="wrap">
      <p className="eyebrow">{app.company?.proposed_name_1 || 'New registration'} · {app.status}</p>
      <h2>Step {step + 1} of {STEPS.length}: {STEPS[step]}</h2>
      <div className="tabs">{STEPS.map((s, i) => <button key={s} className={i === step ? 'active' : ''} onClick={() => go(i)}>{i + 1}. {s}</button>)}</div>
      {locked && <p className="err">This application is closed. Only an admin can change it.</p>}
      <fieldset disabled={locked}>
        {step === 0 && <Company app={app} save={save} next={() => go(1)} />}
        {person && <People key={person.key} def={person} items={app[person.key] || []} save={save} />}
        {step === 5 && <Office company={app.company || {}} edit={() => go(0)} />}
        {step === 6 && <Documents app={app} save={save} />}
        {step === 7 && <Review app={app} user={user} save={save} />}
      </fieldset>
      <p role="status">{msg}</p>
      <div className="row">
        {step > 0 && <button onClick={() => go(step - 1)}>Back</button>}
        {step < STEPS.length - 1 && <button onClick={() => go(step + 1)}>Next</button>}
        <a href="#/crp">All applications</a>
      </div>
    </div>
  );
}

function Company({ app, save, next }) {
  const [values, setValues] = useState(app.company || {});
  const [errors, setErrors] = useState({});
  async function submit(e) {
    e.preventDefault();
    const found = validate(crp.companyFields, values);
    setErrors(found);
    if (!Object.keys(found).length && (await save({ company: values }))) next();
  }
  // A draft keeps unfinished work; the full check runs on "Save and continue" and again at submit.
  return (
    <form className="card fields" onSubmit={submit} noValidate>
      <Fields fields={crp.companyFields} values={values} errors={errors} onChange={setValues} />
      <div className="row">
        {app.status === 'Draft' && <button type="button" onClick={() => save({ company: values }, 'Draft saved.')}>Save draft</button>}
        <button className="gold">Save and continue</button>
      </div>
      {Object.keys(errors).length > 0 && <p className="err">Fix the fields marked above.</p>}
    </form>
  );
}

function People({ def, items, save }) {
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  async function add(e) {
    e.preventDefault();
    const found = validate(def.fields, values);
    setErrors(found);
    if (Object.keys(found).length) return;
    if (await save({ [def.key]: arrayUnion({ ...values, uid: crypto.randomUUID() }) }, `${def.label} added.`)) setValues({});
  }
  return (
    <>
      <div className="card">
        <h3>Added ({items.length})</h3>
        {items.map((p) => (
          <div className="row between" key={p.uid}>
            <span>{p.full_name} · {p.nic_passport}</span>
            <button type="button" onClick={() => window.confirm(`Remove ${p.full_name}?`) && save({ [def.key]: arrayRemove(p) }, 'Removed.')}>Remove</button>
          </div>
        ))}
      </div>
      <form className="card fields" onSubmit={add} noValidate>
        <Fields fields={def.fields} values={values} errors={errors} onChange={setValues} />
        <div className="row"><button className="gold">Add {def.label.toLowerCase()}</button></div>
      </form>
    </>
  );
}

function Office({ company, edit }) {
  const parts = ['address_line1', 'address_line2', 'city', 'mail_address', 'ds_office', 'district', 'province', 'postal_code'].map((k) => company[k]).filter(Boolean);
  return <div className="card"><p>{parts.join(', ') || 'No address saved yet.'}</p><button type="button" onClick={edit}>Edit in step 1</button></div>;
}

function Documents({ app, save }) {
  const [type, setType] = useState(crp.documentTypes[0]);
  const [busy, setBusy] = useState('');
  async function upload(e) {
    const input = e.target;
    const f = input.files[0];
    if (!f) return;
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(f.type) || f.size >= 5 * 1024 * 1024) {
      input.value = '';
      return setBusy('Only PDF, PNG or JPG under 5 MB.');
    }
    setBusy('Uploading...');
    try {
      const path = `applications/${app.id}/${crypto.randomUUID()}`;
      await uploadBytes(ref(storage, path), f, { contentType: f.type });
      await save({ documents: arrayUnion({ type, name: f.name, path }) }, 'Document uploaded.');
      setBusy('');
    } catch {
      setBusy('Upload failed.');
    }
    input.value = '';
  }
  const open = async (path) => window.open(await getDownloadURL(ref(storage, path)), '_blank', 'noopener');
  return (
    <div className="card">
      <p>Required: {crp.requiredDocuments.join(', ')}</p>
      <label>Document type<select value={type} onChange={(e) => setType(e.target.value)}>{crp.documentTypes.map((t) => <option key={t}>{t}</option>)}</select></label>
      <label>File<input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={upload} /></label>
      <p role="status">{busy}</p>
      {(app.documents || []).map((d) => (
        <div className="row between" key={d.path}>
          <span>{d.type}: {d.name}</span>
          <span className="row">
            <button type="button" onClick={() => open(d.path)}>View</button>
            <button type="button" onClick={() => save({ documents: arrayRemove(d) }, 'Removed from application.')}>Remove</button>
          </span>
        </div>
      ))}
    </div>
  );
}

function Review({ app, user, save }) {
  const problems = problemsFor(app);
  const statuses = user.role === 'admin' ? ADMIN_STATUSES : STAFF_STATUSES;
  return (
    <div className="card">
      <h3>Company</h3>
      <dl>{crp.companyFields.map((f) => <div key={f.name}><dt>{f.label}</dt><dd>{app.company?.[f.name] || '-'}</dd></div>)}</dl>
      {crp.people.map((p) => <p key={p.key}><b>{p.label}s:</b> {(app[p.key] || []).map((x) => x.full_name).join(', ') || '-'}</p>)}
      <p><b>Documents:</b> {(app.documents || []).map((d) => d.type).join(', ') || '-'}</p>
      {problems.length > 0 && <ul className="err">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      <div className="row">
        {app.status === 'Draft'
          ? <button type="button" className="gold" disabled={problems.length > 0} onClick={() => save({ status: 'Submitted' }, 'Application submitted.')}>Submit application</button>
          : <label>Status<select value={app.status} onChange={(e) => save({ status: e.target.value }, 'Status updated.')}>
            {(statuses.includes(app.status) ? statuses : [app.status, ...statuses]).map((s) => <option key={s}>{s}</option>)}
          </select></label>}
        <button type="button" onClick={() => window.print()}>Print / save as PDF</button>
      </div>
    </div>
  );
}
