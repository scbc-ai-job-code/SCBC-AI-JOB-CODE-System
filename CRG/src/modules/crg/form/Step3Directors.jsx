import DynamicList from '../components/DynamicList.jsx';
import Field from '../components/Field.jsx';
import { emptyDirector } from '../utils/formModel.js';

export default function Step3Directors({ form, update, errors, disabled }) {
  const s = (k, label, extra = {}) => <Field label={label} value={form.secretary[k]} onChange={(v) => update(`secretary.${k}`, v)} error={errors[`secretary.${k}`]} disabled={disabled} required {...extra} />;
  return (
    <>
      <h5 className="mb-3">Directors' details</h5>
      <DynamicList title="Director" items={form.directors} onChange={(v) => update('directors', v)} createItem={emptyDirector} disabled={disabled} error={errors.directors} addLabel="Add director">
        {(d, i, set) => {
          const p = (k) => `directors.${i}.${k}`;
          return (
            <>
              <Field label="Director Name" required value={d.name} onChange={(v) => set('name', v)} error={errors[p('name')]} disabled={disabled} />
              <Field label="NIC / Passport No" required value={d.idNo} onChange={(v) => set('idNo', v)} error={errors[p('idNo')]} disabled={disabled} />
              <Field label="Address" required value={d.address} onChange={(v) => set('address', v)} error={errors[p('address')]} disabled={disabled} />
              <Field label="Email" required type="email" value={d.email} onChange={(v) => set('email', v)} error={errors[p('email')]} disabled={disabled} />
              <Field label="Phone" required type="tel" value={d.phone} onChange={(v) => set('phone', v)} error={errors[p('phone')]} disabled={disabled} />
              <Field label="Director has given consent to act" required type="checkbox" value={d.consent} onChange={(v) => set('consent', v)} error={errors[p('consent')]} disabled={disabled} />
            </>
          );
        }}
      </DynamicList>
      <h5 className="mt-4 mb-3">Company Secretary</h5>
      <div className="row g-3">
        {s('name', 'Secretary Name')}
        {s('regNo', 'Registration No / NIC')}
        {s('address', 'Address')}
        {s('contact', 'Contact (Phone)', { type: 'tel' })}
      </div>
    </>
  );
}
