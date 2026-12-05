import { useEffect, useState } from 'react';
import Field from './Field.jsx';
import { PAYMENT_STATUS } from '../constants.js';
import { updatePayment } from '../services/crgService.js';
import { canUpdatePayment, validatePayment } from '../utils/workflow.js';

// Staff (owner) can keep payment details up to date until the application is Completed.
export default function PaymentPanel({ app, user }) {
  const [payment, setPayment] = useState(app.payment || { status: 'Unpaid', date: '', receiptNo: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (app.payment) setPayment(app.payment); }, [app.payment]);
  if (!canUpdatePayment(app, user)) return null;

  const set = (k) => (v) => { setPayment((p) => ({ ...p, [k]: v })); setMessage(null); };
  const save = async (e) => {
    e.preventDefault();
    const found = validatePayment(payment);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try { await updatePayment(app, user, payment); setMessage({ ok: true, text: 'Payment details saved.' }); } catch (err) { setMessage({ ok: false, text: err.message }); } finally { setBusy(false); }
  };

  return (
    <form className="card mb-3" onSubmit={save} noValidate>
      <div className="card-header"><strong>Update payment details</strong></div>
      <div className="card-body">
        {message && <div className={`alert alert-${message.ok ? 'success' : 'danger'} py-2`}>{message.text}</div>}
        <div className="row g-3 mb-3">
          <Field label="Payment Status" type="select" options={PAYMENT_STATUS} value={payment.status} onChange={set('status')} error={errors['payment.status']} col="col-md-4" />
          <Field label="Payment Date" type="date" value={payment.date} onChange={set('date')} error={errors['payment.date']} col="col-md-4" required={payment.status !== 'Unpaid'} />
          <Field label="Receipt / Reference No" value={payment.receiptNo} onChange={set('receiptNo')} error={errors['payment.receiptNo']} col="col-md-4" required={payment.status === 'Paid'} />
        </div>
        <button className="btn btn-outline-primary" disabled={busy}>{busy ? 'Saving...' : 'Save payment details'}</button>
      </div>
    </form>
  );
}
