import Field from '../components/Field.jsx';
import { DISTRICTS, DISTRICTS_BY_PROVINCE, PROVINCES } from '../constants.js';

export default function Step1Company({ form, update, errors, disabled }) {
  const f = (path, label, extra = {}) => (
    <Field label={label} value={path.split('.').reduce((o, k) => o?.[k], form)} onChange={(v) => update(path, v)} error={errors[path]} disabled={disabled} {...extra} />
  );

  const selectedProvince = form.company?.province || '';
  const districtOptions = selectedProvince ? (DISTRICTS_BY_PROVINCE[selectedProvince] || []) : DISTRICTS;

  const onProvinceChange = (province) => {
    update('company.province', province);
    const allowed = DISTRICTS_BY_PROVINCE[province] || [];
    if (form.company?.district && !allowed.includes(form.company.district)) {
      update('company.district', '');
    }
  };

  return (
    <>
      <h5 className="mb-3">Client details</h5>
      <div className="row g-3 mb-4">
        {f('client.name', 'Client Name', { required: true })}
        {f('client.idNo', 'NIC / Passport No', { required: true, help: 'Old NIC 123456789V, new NIC 12 digits, or passport number' })}
        {f('client.phone', 'Phone', { required: true, type: 'tel' })}
        {f('client.email', 'Email', { required: true, type: 'email' })}
      </div>
      <h5 className="mb-3">Company details</h5>
      <div className="row g-3">
        {f('company.names.primary', 'Proposed Company Name (Primary)', { required: true, col: 'col-12' })}
        {f('company.names.alt1', 'Alternative Name 1')}
        {f('company.names.alt2', 'Alternative Name 2')}
        {f('company.objectives', 'Guarantee Objectives', { required: true, type: 'textarea', rows: 4, col: 'col-12' })}
        {f('company.registeredAddress', 'Registered Address', { required: true, type: 'textarea', col: 'col-12' })}
        {f('company.province', 'Province', {
          required: true,
          type: 'select',
          placeholder: 'Select province',
          options: PROVINCES,
          onChange: onProvinceChange,
        })}
        {f('company.district', 'District', {
          required: true,
          type: 'select',
          placeholder: 'Select district',
          options: districtOptions,
        })}
      </div>
    </>
  );
}
