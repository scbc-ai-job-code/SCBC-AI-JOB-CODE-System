import DynamicList from '../components/DynamicList.jsx';
import Field from '../components/Field.jsx';
import { emptyMember } from '../utils/formModel.js';
import { calcTotal, formatLKR } from '../utils/fees.js';

export default function Step2Members({ form, update, errors, disabled }) {
  const totalGuarantee = form.members.reduce((sum, m) => calcTotal(sum, m.guaranteeAmount), 0);
  return (
    <>
      <h5 className="mb-3">Members' details</h5>
      <DynamicList title="Member" items={form.members} onChange={(v) => update('members', v)} createItem={emptyMember} disabled={disabled} error={errors.members} addLabel="Add member">
        {(m, i, set) => {
          const p = (k) => `members.${i}.${k}`;
          return (
            <>
              <Field label="Member Name" required value={m.name} onChange={(v) => set('name', v)} error={errors[p('name')]} disabled={disabled} />
              <Field label="NIC / Passport No" required value={m.idNo} onChange={(v) => set('idNo', v)} error={errors[p('idNo')]} disabled={disabled} />
              <Field label="Address" required value={m.address} onChange={(v) => set('address', v)} error={errors[p('address')]} disabled={disabled} />
              <Field label="Phone" required type="tel" value={m.phone} onChange={(v) => set('phone', v)} error={errors[p('phone')]} disabled={disabled} />
              <Field label="Guarantee Amount (LKR)" required type="number" value={m.guaranteeAmount} onChange={(v) => set('guaranteeAmount', v)} error={errors[p('guaranteeAmount')]} disabled={disabled} />
            </>
          );
        }}
      </DynamicList>
      <div className="mt-3 text-end"><strong>Total guarantee: {formatLKR(totalGuarantee)}</strong></div>
    </>
  );
}
