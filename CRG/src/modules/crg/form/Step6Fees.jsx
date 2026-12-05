import Field from '../components/Field.jsx';
import { PAYMENT_STATUS } from '../constants.js';
import { calcTotal, formatLKR } from '../utils/fees.js';

export default function Step6Fees({ form, update, errors, disabled }) {
  const total = calcTotal(form.fees.governmentFee, form.fees.serviceFee);
  const paid = form.payment.status;
  return (
    <>
      <h5 className="mb-3">Fee & payment details</h5>
      <div className="row g-3">
        <Field label="Government Fee (LKR)" required type="number" value={form.fees.governmentFee} onChange={(v) => update('fees.governmentFee', v)} error={errors['fees.governmentFee']} disabled={disabled} />
        <Field label="Service Fee (LKR)" required type="number" value={form.fees.serviceFee} onChange={(v) => update('fees.serviceFee', v)} error={errors['fees.serviceFee']} disabled={disabled} />
        <div className="col-12"><div className="alert alert-secondary mb-0 d-flex justify-content-between"><span>Total (auto-calculated)</span><strong>{formatLKR(total)}</strong></div></div>
        <Field label="Payment Status" required type="select" options={PAYMENT_STATUS} value={form.payment.status} onChange={(v) => update('payment.status', v)} error={errors['payment.status']} disabled={disabled} />
        <Field label="Payment Date" type="date" required={paid !== 'Unpaid'} value={form.payment.date} onChange={(v) => update('payment.date', v)} error={errors['payment.date']} disabled={disabled} />
        <Field label="Receipt / Reference No" required={paid === 'Paid'} value={form.payment.receiptNo} onChange={(v) => update('payment.receiptNo', v)} error={errors['payment.receiptNo']} disabled={disabled} />
      </div>
    </>
  );
}
