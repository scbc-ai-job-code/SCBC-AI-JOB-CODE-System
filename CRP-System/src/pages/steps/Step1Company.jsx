import { useState } from "react";
import AddressSelects from "../../components/AddressSelects.jsx";
import { toSinhala, toTamil } from "../../utils/transliterate.js";

const COMPANY_TYPES = [
  "Private Ltd",
  "Public Ltd",
  "Sole Proprietorship",
  "Partnership",
];

export default function Step1Company({
  formData,
  onFieldChange,
  onFieldsChange,
  onFieldBlur,
  errors = {},
  showToast,
}) {
  const [suggesting, setSuggesting] = useState({ sinhala: false, tamil: false });

  function handleChange(field) {
    return (e) => {
      onFieldChange(field, e.target.value);
    };
  }

  async function suggestTranslation(langKey, targetField, translator) {
    const sourceText = (formData.companyName || "").trim();
    if (!sourceText) {
      if (showToast) showToast("Auto-suggest failed", "error");
      return;
    }

    setSuggesting((prev) => ({ ...prev, [langKey]: true }));
    try {
      const result = await translator(sourceText);
      if (!result || !result.trim()) {
        if (showToast) showToast("Auto-suggest failed", "error");
        return;
      }
      onFieldChange(targetField, result.trim());
    } catch {
      if (showToast) showToast("Auto-suggest failed", "error");
    } finally {
      setSuggesting((prev) => ({ ...prev, [langKey]: false }));
    }
  }

  function handleSinhala() {
    suggestTranslation("sinhala", "nameSinhala", toSinhala);
  }

  function handleTamil() {
    suggestTranslation("tamil", "nameTamil", toTamil);
  }

  function fieldClass(name) {
    return errors[name] ? "field has-error" : "field";
  }

  return (
    <div className="form-shell">
      <div className="glass">
        <h3>Company Details</h3>
        <div className="form-grid">
          <div className={fieldClass("companyType")}>
            <label htmlFor="companyType">Company Type</label>
            <select
              id="companyType"
              value={formData.companyType || ""}
              onChange={handleChange("companyType")}
              onBlur={onFieldBlur}
            >
              <option value="">Select company type</option>
              {COMPANY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            {errors.companyType && <p className="err">{errors.companyType}</p>}
          </div>

          <div className={fieldClass("applicantName")}>
            <label htmlFor="applicantName">Applicant Name</label>
            <input
              id="applicantName"
              type="text"
              value={formData.applicantName || ""}
              onChange={handleChange("applicantName")}
              onBlur={onFieldBlur}
            />
            {errors.applicantName && (
              <p className="err">{errors.applicantName}</p>
            )}
          </div>

          <div className={fieldClass("companyName")}>
            <label htmlFor="companyName">Company Name</label>
            <input
              id="companyName"
              type="text"
              value={formData.companyName || ""}
              onChange={handleChange("companyName")}
              onBlur={onFieldBlur}
            />
            <div className="row">
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleSinhala}
                disabled={suggesting.sinhala}
              >
                {suggesting.sinhala ? "Suggesting..." : "Suggest Sinhala"}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleTamil}
                disabled={suggesting.tamil}
              >
                {suggesting.tamil ? "Suggesting..." : "Suggest Tamil"}
              </button>
            </div>
            {errors.companyName && <p className="err">{errors.companyName}</p>}
          </div>

          <div className={fieldClass("abbreviation")}>
            <label htmlFor="abbreviation">Abbreviation</label>
            <input
              id="abbreviation"
              type="text"
              value={formData.abbreviation || ""}
              onChange={handleChange("abbreviation")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("nameSinhala")}>
            <label htmlFor="nameSinhala">Name in Sinhala</label>
            <input
              id="nameSinhala"
              type="text"
              value={formData.nameSinhala || ""}
              onChange={handleChange("nameSinhala")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("nameTamil")}>
            <label htmlFor="nameTamil">Name in Tamil</label>
            <input
              id="nameTamil"
              type="text"
              value={formData.nameTamil || ""}
              onChange={handleChange("nameTamil")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("businessActivity")}>
            <label htmlFor="businessActivity">Business Activity</label>
            <input
              id="businessActivity"
              type="text"
              value={formData.businessActivity || ""}
              onChange={handleChange("businessActivity")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("statedCapital")}>
            <label htmlFor="statedCapital">Stated Capital</label>
            <input
              id="statedCapital"
              type="number"
              value={formData.statedCapital ?? ""}
              onChange={handleChange("statedCapital")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("shareInvestment")}>
            <label htmlFor="shareInvestment">Share Investment</label>
            <input
              id="shareInvestment"
              type="number"
              value={formData.shareInvestment ?? ""}
              onChange={handleChange("shareInvestment")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("contactEmail")}>
            <label htmlFor="contactEmail">Contact Email</label>
            <input
              id="contactEmail"
              type="email"
              value={formData.contactEmail || ""}
              onChange={handleChange("contactEmail")}
              onBlur={onFieldBlur}
            />
            {errors.contactEmail && (
              <p className="err">{errors.contactEmail}</p>
            )}
          </div>

          <div className={fieldClass("contactNumber")}>
            <label htmlFor="contactNumber">Contact Number</label>
            <input
              id="contactNumber"
              type="tel"
              value={formData.contactNumber || ""}
              onChange={handleChange("contactNumber")}
              onBlur={onFieldBlur}
            />
            {errors.contactNumber && (
              <p className="err">{errors.contactNumber}</p>
            )}
          </div>
        </div>

        <div className={fieldClass("businessDescription")}>
          <label htmlFor="businessDescription">Business Description</label>
          <textarea
            id="businessDescription"
            rows={3}
            value={formData.businessDescription || ""}
            onChange={handleChange("businessDescription")}
            onBlur={onFieldBlur}
          />
        </div>
      </div>

      <div className="glass">
        <h3>Address &amp; Location</h3>
        <div className="form-grid">
          <div className={fieldClass("address1")}>
            <label htmlFor="address1">Address Line 1</label>
            <input
              id="address1"
              type="text"
              value={formData.address1 || ""}
              onChange={handleChange("address1")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("address2")}>
            <label htmlFor="address2">Address Line 2</label>
            <input
              id="address2"
              type="text"
              value={formData.address2 || ""}
              onChange={handleChange("address2")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("city")}>
            <label htmlFor="city">City</label>
            <input
              id="city"
              type="text"
              value={formData.city || ""}
              onChange={handleChange("city")}
              onBlur={onFieldBlur}
            />
          </div>

          <div className={fieldClass("mailAddress")}>
            <label htmlFor="mailAddress">Mailing Address</label>
            <input
              id="mailAddress"
              type="text"
              value={formData.mailAddress || ""}
              onChange={handleChange("mailAddress")}
              onBlur={onFieldBlur}
            />
          </div>

          <AddressSelects
            idPrefix="company"
            value={formData}
            onChange={onFieldsChange}
            errors={errors}
            onBlur={onFieldBlur}
          />

          <div className={fieldClass("postalCode")}>
            <label htmlFor="postalCode">Postal Code</label>
            <input
              id="postalCode"
              type="text"
              value={formData.postalCode || ""}
              onChange={handleChange("postalCode")}
              onBlur={onFieldBlur}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
