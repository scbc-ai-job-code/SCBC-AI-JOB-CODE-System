import DynamicList from '../components/DynamicList.jsx';
import Field from '../components/Field.jsx';
import { emptyBO } from '../utils/formModel.js';

export default function Step4BeneficialOwners({ form, update, errors, disabled }) {
  return (
    <>
      <h5 className="mb-3">Beneficial Owner (BO) details</h5>
      <p className="text-muted">A beneficial owner is a person who ultimately owns or controls the company.</p>
      <DynamicList title="Beneficial Owner" items={form.beneficialOwners} onChange={(v) => update('beneficialOwners', v)} createItem={emptyBO} disabled={disabled} error={errors.beneficialOwners} addLabel="Add beneficial owner">
        {(b, i, set) => {
          const p = (k) => `beneficialOwners.${i}.${k}`;
          return (
            <>
              <Field label="BO Name" required value={b.name} onChange={(v) => set('name', v)} error={errors[p('name')]} disabled={disabled} />
              <Field label="NIC / Passport No" required value={b.idNo} onChange={(v) => set('idNo', v)} error={errors[p('idNo')]} disabled={disabled} />
              <Field label="Nationality" required value={b.nationality} onChange={(v) => set('nationality', v)} error={errors[p('nationality')]} disabled={disabled} />
              <Field label="Address" required value={b.address} onChange={(v) => set('address', v)} error={errors[p('address')]} disabled={disabled} />
              <Field label="Nature of Control" required col="col-12" value={b.natureOfControl} onChange={(v) => set('natureOfControl', v)} error={errors[p('natureOfControl')]} disabled={disabled} help="e.g. voting rights, right to appoint directors, other control" />
            </>
          );
        }}
      </DynamicList>
    </>
  );
}
