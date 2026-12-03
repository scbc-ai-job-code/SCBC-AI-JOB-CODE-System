import AddressSelects from "../../components/AddressSelects.jsx";

const ADDRESS_PREVIEW_FIELDS = [
  { key: "address1", label: "Address Line 1" },
  { key: "address2", label: "Address Line 2" },
  { key: "city", label: "City" },
  { key: "mailAddress", label: "Mailing Address" },
  { key: "province", label: "Province" },
  { key: "district", label: "District" },
  { key: "dsOffice", label: "DS Office" },
  { key: "postalCode", label: "Postal Code" },
];

export default function Step6Office({
  formData,
  onFieldChange,
  onFieldBlur,
  onEditCompanyAddress,
  errors = {},
}) {
  const sameAsCompany = Boolean(formData.officeSameAsCompany);
  const office = formData.registeredOffice || {};

  function handleToggleSame(e) {
    onFieldChange("officeSameAsCompany", e.target.checked);
    if (onFieldBlur) onFieldBlur();
  }

  function handleOfficeChange(updates) {
    onFieldChange("registeredOffice", {
      ...office,
      ...updates,
    });
  }

  function fieldClass(name) {
    return errors[name] ? "field has-error" : "field";
  }

  return (
    <div className="form-shell">
      <div className="glass">
        <div className="row between">
          <h3>Registered Office Address</h3>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onEditCompanyAddress}
          >
            Edit company address
          </button>
        </div>

        <label className="check" htmlFor="officeSameAsCompany">
          <input
            id="officeSameAsCompany"
            type="checkbox"
            checked={sameAsCompany}
            onChange={handleToggleSame}
          />
          <span>Same as company address?</span>
        </label>
      </div>

      <div className="glass">
        {sameAsCompany ? (
          <>
            <h3>Company Address Preview (Read-Only)</h3>
            <div className="form-grid">
              {ADDRESS_PREVIEW_FIELDS.map((item) => (
                <div key={item.key} className="field">
                  <label htmlFor={`preview-${item.key}`}>{item.label}</label>
                  <input
                    id={`preview-${item.key}`}
                    type="text"
                    value={formData[item.key] || "—"}
                    readOnly
                  />
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <h3>Registered Office Details</h3>
            <div className="form-grid">
              <div className={fieldClass("address1")}>
                <label htmlFor="office-address1">Address Line 1</label>
                <input
                  id="office-address1"
                  type="text"
                  value={office.address1 || ""}
                  onChange={(e) =>
                    handleOfficeChange({ address1: e.target.value })
                  }
                  onBlur={onFieldBlur}
                />
                {errors.address1 && <p className="err">{errors.address1}</p>}
              </div>

              <div className={fieldClass("address2")}>
                <label htmlFor="office-address2">Address Line 2</label>
                <input
                  id="office-address2"
                  type="text"
                  value={office.address2 || ""}
                  onChange={(e) =>
                    handleOfficeChange({ address2: e.target.value })
                  }
                  onBlur={onFieldBlur}
                />
              </div>

              <div className={fieldClass("city")}>
                <label htmlFor="office-city">City</label>
                <input
                  id="office-city"
                  type="text"
                  value={office.city || ""}
                  onChange={(e) => handleOfficeChange({ city: e.target.value })}
                  onBlur={onFieldBlur}
                />
                {errors.city && <p className="err">{errors.city}</p>}
              </div>

              <div className={fieldClass("mailAddress")}>
                <label htmlFor="office-mailAddress">Mailing Address</label>
                <input
                  id="office-mailAddress"
                  type="text"
                  value={office.mailAddress || ""}
                  onChange={(e) =>
                    handleOfficeChange({ mailAddress: e.target.value })
                  }
                  onBlur={onFieldBlur}
                />
              </div>

              <AddressSelects
                idPrefix="office"
                value={office}
                onChange={handleOfficeChange}
                errors={errors}
                onBlur={onFieldBlur}
              />

              <div className={fieldClass("postalCode")}>
                <label htmlFor="office-postalCode">Postal Code</label>
                <input
                  id="office-postalCode"
                  type="text"
                  value={office.postalCode || ""}
                  onChange={(e) =>
                    handleOfficeChange({ postalCode: e.target.value })
                  }
                  onBlur={onFieldBlur}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
