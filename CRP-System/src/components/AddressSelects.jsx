import {
  districtsByProvince,
  dsByDistrict,
  provinces,
} from "../data/sriLankaData.js";

/**
 * Reusable cascading Province -> District -> DS Office selects.
 * Accepts `{ value, onChange, errors, onBlur, idPrefix }`.
 */
export default function AddressSelects({
  value = {},
  onChange,
  errors = {},
  onBlur,
  idPrefix = "addr",
}) {
  const province = value.province || "";
  const district = value.district || "";
  const dsOffice = value.dsOffice || "";

  const availableDistricts = province
    ? districtsByProvince[province] || []
    : [];
  const availableDsOffices = district ? dsByDistrict[district] || [] : [];

  function handleProvinceChange(e) {
    onChange({
      province: e.target.value,
      district: "",
      dsOffice: "",
    });
  }

  function handleDistrictChange(e) {
    onChange({
      district: e.target.value,
      dsOffice: "",
    });
  }

  function handleDsChange(e) {
    onChange({
      dsOffice: e.target.value,
    });
  }

  return (
    <>
      <div className={errors.province ? "field has-error" : "field"}>
        <label htmlFor={`${idPrefix}-province`}>Province</label>
        <select
          id={`${idPrefix}-province`}
          value={province}
          onChange={handleProvinceChange}
          onBlur={onBlur}
        >
          <option value="">Select province</option>
          {provinces.map((prov) => (
            <option key={prov} value={prov}>
              {prov}
            </option>
          ))}
        </select>
        {errors.province && <p className="err">{errors.province}</p>}
      </div>

      <div className={errors.district ? "field has-error" : "field"}>
        <label htmlFor={`${idPrefix}-district`}>District</label>
        <select
          id={`${idPrefix}-district`}
          value={district}
          onChange={handleDistrictChange}
          onBlur={onBlur}
          disabled={!province}
        >
          <option value="">Select district</option>
          {availableDistricts.map((dist) => (
            <option key={dist} value={dist}>
              {dist}
            </option>
          ))}
        </select>
        {errors.district && <p className="err">{errors.district}</p>}
      </div>

      <div className={errors.dsOffice ? "field has-error" : "field"}>
        <label htmlFor={`${idPrefix}-dsOffice`}>DS Office</label>
        <select
          id={`${idPrefix}-dsOffice`}
          value={dsOffice}
          onChange={handleDsChange}
          onBlur={onBlur}
          disabled={!district}
        >
          <option value="">Select DS office</option>
          {availableDsOffices.map((ds) => (
            <option key={ds} value={ds}>
              {ds}
            </option>
          ))}
        </select>
        {errors.dsOffice && <p className="err">{errors.dsOffice}</p>}
      </div>
    </>
  );
}
