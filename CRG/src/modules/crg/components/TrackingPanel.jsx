import { useState } from 'react';
import Field from './Field.jsx';
import { recordTracking } from '../services/crgService.js';
import { trackingStepFor } from '../utils/workflow.js';
import { todayISO } from '../utils/format.js';

// Staff (owner) records the references from the external eROC / BO portals. One step at a time, in order.
export default function TrackingPanel({ app, user }) {
  const step = trackingStepFor(app, user);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  if (!step) return null;

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrors({}); setMessage('');
    try { await recordTracking(app, user, values); setValues({}); } catch (err) { setErrors(err.errors || {}); setMessage(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="card border-primary mb-3">
      <div className="card-header bg-primary-subtle"><strong>{step.title}</strong></div>
      <form className="card-body" onSubmit={submit} noValidate>
        <p className="text-muted">Submit manually on the external portal first, then record the reference here. Next status: <strong>{step.to}</strong></p>
        {message && <div className="alert alert-danger py-2">{message}</div>}
        <div className="row g-3 mb-3">
          {step.fields.map((f) => (
            <Field key={f.name} label={f.label} type={f.type} required value={values[f.name] ?? ''} error={errors[f.name]}
              onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} {...(f.type === 'date' ? { help: `Not later than ${todayISO()}` } : {})} />
          ))}
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : `Save and move to "${step.to}"`}</button>
      </form>
    </div>
  );
}
