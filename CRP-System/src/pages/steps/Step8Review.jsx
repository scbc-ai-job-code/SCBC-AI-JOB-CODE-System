import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../../firebase.js";
import {
  DOCUMENT_CARDS,
  getSubmissionIssues,
} from "../../utils/registrationValidation.js";
import {
  isFirebaseConfigured,
  saveLocalRegistration,
  withTimeout,
} from "../../utils/firestoreSync.js";
import { openStoredDocument } from "../../utils/firestoreFileStorage.js";

function displayVal(value) {
  return value !== undefined && value !== null && String(value).trim() !== ""
    ? String(value)
    : "—";
}

export default function Step8Review({
  registrationId,
  refNo,
  formData = {},
  documents = {},
  documentNames = {},
  documentMeta = {},
  showToast,
}) {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [validationNotice, setValidationNotice] = useState("");
  const [openingKey, setOpeningKey] = useState("");

  const directors = formData.directors || [];
  const stakeholders = formData.stakeholders || [];
  const secretaries = formData.secretaries || [];
  const beneficialOwners = formData.beneficialOwners || [];

  const officeSource = formData.officeSameAsCompany
    ? formData
    : formData.registeredOffice || {};

  async function handleSubmitApplication() {
    const issues = getSubmissionIssues(formData, documents);
    if (issues.length > 0) {
      setValidationNotice(`Please complete: ${issues.join("; ")}.`);
      return;
    }

    setValidationNotice("");
    setSubmitting(true);
    saveLocalRegistration(registrationId, {
      status: "pending",
      submittedAt: Date.now(),
    });

    if (isFirebaseConfigured() && !registrationId.startsWith("local-")) {
      try {
        await withTimeout(
          setDoc(
            doc(db, "registrations", registrationId),
            {
              status: "pending",
              submittedAt: serverTimestamp(),
            },
            { merge: true }
          ),
          3500,
          "Submit timed out"
        );
      } catch (err) {
        if (showToast) {
          showToast(
            err?.message || "Submitted locally (cloud sync delayed)",
            "info"
          );
        }
      }
    }

    navigate("/dashboard", {
      state: { flash: "Application submitted. Status: Pending review." },
    });
  }

  return (
    <div className="form-shell">
      {validationNotice && <div className="notice">{validationNotice}</div>}

      <div className="report-paper">
        <div className="report-title">
          <h2>Company Registration Summary</h2>
          <p className="muted">Reference: {refNo || registrationId}</p>
        </div>

        <div className="report-block">
          <h3>Company details</h3>
          <div className="form-grid">
            <div>
              <small className="muted">Company Type</small>
              <div>{displayVal(formData.companyType)}</div>
            </div>
            <div>
              <small className="muted">Company Name</small>
              <div>{displayVal(formData.companyName)}</div>
            </div>
            <div>
              <small className="muted">Applicant Name</small>
              <div>{displayVal(formData.applicantName)}</div>
            </div>
            <div>
              <small className="muted">Abbreviation</small>
              <div>{displayVal(formData.abbreviation)}</div>
            </div>
            <div>
              <small className="muted">Name (Sinhala)</small>
              <div>{displayVal(formData.nameSinhala)}</div>
            </div>
            <div>
              <small className="muted">Name (Tamil)</small>
              <div>{displayVal(formData.nameTamil)}</div>
            </div>
            <div>
              <small className="muted">Business Activity</small>
              <div>{displayVal(formData.businessActivity)}</div>
            </div>
            <div>
              <small className="muted">Stated Capital</small>
              <div>{displayVal(formData.statedCapital)}</div>
            </div>
            <div>
              <small className="muted">Share Investment</small>
              <div>{displayVal(formData.shareInvestment)}</div>
            </div>
            <div>
              <small className="muted">Contact Email</small>
              <div>{displayVal(formData.contactEmail)}</div>
            </div>
            <div>
              <small className="muted">Contact Number</small>
              <div>{displayVal(formData.contactNumber)}</div>
            </div>
            <div>
              <small className="muted">Company Location</small>
              <div>
                {[
                  formData.address1,
                  formData.address2,
                  formData.city,
                  formData.dsOffice,
                  formData.district,
                  formData.province,
                  formData.postalCode,
                ]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </div>
            </div>
          </div>
          {formData.businessDescription && (
            <p className="muted">{formData.businessDescription}</p>
          )}
        </div>

        <div className="report-block">
          <h3>Directors ({directors.length})</h3>
          {directors.length === 0 ? (
            <p className="muted">No directors added.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>NIC / Passport</th>
                    <th>Nationality</th>
                    <th>District / DS</th>
                    <th>Contact</th>
                  </tr>
                </thead>
                <tbody>
                  {directors.map((d, idx) => (
                    <tr key={`${d.nicPassport || "dir"}-${idx}`}>
                      <td>{displayVal(d.fullName)}</td>
                      <td>{displayVal(d.nicPassport)}</td>
                      <td>{displayVal(d.nationality)}</td>
                      <td>
                        {[d.dsOffice, d.district].filter(Boolean).join(", ") ||
                          "—"}
                      </td>
                      <td>
                        {[d.email, d.phone].filter(Boolean).join(" / ") || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="report-block">
          <h3>Stakeholders ({stakeholders.length})</h3>
          {stakeholders.length === 0 ? (
            <p className="muted">No stakeholders added.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>NIC / Passport</th>
                    <th>Shares</th>
                    <th>Share Type</th>
                    <th>District / DS</th>
                  </tr>
                </thead>
                <tbody>
                  {stakeholders.map((s, idx) => (
                    <tr key={`${s.nicPassport || "sh"}-${idx}`}>
                      <td>{displayVal(s.fullName)}</td>
                      <td>{displayVal(s.nicPassport)}</td>
                      <td>{displayVal(s.numberOfShares)}</td>
                      <td>{displayVal(s.shareType)}</td>
                      <td>
                        {[s.dsOffice, s.district].filter(Boolean).join(", ") ||
                          "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="report-block">
          <h3>Company Secretary ({secretaries.length})</h3>
          {secretaries.length === 0 ? (
            <p className="muted">No company secretary added.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>NIC / Passport</th>
                    <th>Registration No</th>
                    <th>Contact</th>
                  </tr>
                </thead>
                <tbody>
                  {secretaries.map((sec, idx) => (
                    <tr key={`${sec.nicPassport || "sec"}-${idx}`}>
                      <td>{displayVal(sec.fullName)}</td>
                      <td>{displayVal(sec.nicPassport)}</td>
                      <td>{displayVal(sec.registrationNo)}</td>
                      <td>
                        {[sec.email, sec.phone].filter(Boolean).join(" / ") ||
                          "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="report-block">
          <h3>Beneficial Ownership ({beneficialOwners.length})</h3>
          {beneficialOwners.length === 0 ? (
            <p className="muted">No beneficial owners added.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>NIC / Passport</th>
                    <th>Ownership</th>
                    <th>Nature of Control</th>
                  </tr>
                </thead>
                <tbody>
                  {beneficialOwners.map((b, idx) => (
                    <tr key={`${b.nicPassport || "bo"}-${idx}`}>
                      <td>{displayVal(b.fullName)}</td>
                      <td>{displayVal(b.nicPassport)}</td>
                      <td>
                        {b.ownershipPercent !== undefined &&
                        b.ownershipPercent !== ""
                          ? `${b.ownershipPercent}%`
                          : "—"}
                      </td>
                      <td>{displayVal(b.natureOfControl)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="report-block">
          <h3>Registered Office</h3>
          <p className="muted">
            {formData.officeSameAsCompany
              ? "Same as company address"
              : "Separate registered office address"}
          </p>
          <div>
            {[
              officeSource.address1,
              officeSource.address2,
              officeSource.city,
              officeSource.dsOffice,
              officeSource.district,
              officeSource.province,
              officeSource.postalCode,
            ]
              .filter(Boolean)
              .join(", ") || "—"}
          </div>
          {officeSource.mailAddress && (
            <small className="muted">
              Mailing Address: {officeSource.mailAddress}
            </small>
          )}
        </div>

        <div className="report-block">
          <h3>Document Checklist</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>File</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {DOCUMENT_CARDS.map((card) => {
                  const url = documents[card.key];
                  return (
                    <tr key={card.key}>
                      <td>{card.label}</td>
                      <td>
                        {url ? (
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={openingKey === card.key}
                            onClick={async () => {
                              setOpeningKey(card.key);
                              try {
                                await openStoredDocument(
                                  registrationId,
                                  card.key,
                                  url,
                                  documentNames[card.key] || card.label,
                                  documentMeta[card.key]
                                );
                              } catch (err) {
                                if (showToast) {
                                  showToast(
                                    err?.message || "Failed to open document",
                                    "error"
                                  );
                                }
                              } finally {
                                setOpeningKey("");
                              }
                            }}
                          >
                            {openingKey === card.key
                              ? "Opening..."
                              : documentNames[card.key] || "View Document"}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {url ? (
                          <span className="badge ok">Uploaded</span>
                        ) : (
                          <span className="badge bad">Missing</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="row between">
          <span className="muted">
            Verify all sections above before submitting for review.
          </span>
          <button
            type="button"
            className="btn btn-gold"
            onClick={handleSubmitApplication}
            disabled={submitting}
          >
            {submitting ? "Submitting..." : "Submit Application"}
          </button>
        </div>
      </div>
    </div>
  );
}
