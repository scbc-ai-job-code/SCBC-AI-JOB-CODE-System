import { useState } from "react";
import { DOCUMENT_CARDS } from "../../utils/registrationValidation.js";
import {
  openStoredDocument,
  uploadDocumentFree,
} from "../../utils/firestoreFileStorage.js";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg"];

function isAllowedFile(file) {
  const lower = (file.name || "").toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export default function Step7Upload({
  registrationId,
  documents = {},
  documentNames = {},
  documentMeta = {},
  onDocumentUploaded,
  showToast,
}) {
  const [uploadProgress, setUploadProgress] = useState({});
  const [cardErrors, setCardErrors] = useState({});
  const [openingKey, setOpeningKey] = useState("");

  async function handleFileSelect(key, event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!isAllowedFile(file)) {
      const msg = "Only PDF, PNG, JPG, or JPEG files are allowed.";
      setCardErrors((prev) => ({ ...prev, [key]: msg }));
      if (showToast) showToast(msg, "error");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      const msg = "File size must be 5MB or less.";
      setCardErrors((prev) => ({ ...prev, [key]: msg }));
      if (showToast) showToast(msg, "error");
      return;
    }

    setCardErrors((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setUploadProgress((prev) => ({ ...prev, [key]: 0 }));

    try {
      const { url, meta } = await uploadDocumentFree(
        registrationId,
        key,
        file,
        documents,
        documentNames,
        documentMeta,
        (pct) => setUploadProgress((prev) => ({ ...prev, [key]: pct }))
      );
      if (onDocumentUploaded) {
        onDocumentUploaded(key, url, file.name, meta);
      }
      if (showToast) showToast(`${file.name} uploaded`, "success");
    } catch (err) {
      const msg = err?.message || "Upload failed.";
      setCardErrors((prev) => ({ ...prev, [key]: msg }));
      if (showToast) showToast(msg, "error");
    } finally {
      setUploadProgress((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  }

  async function handleDownload(key, url, filename) {
    setOpeningKey(key);
    try {
      await openStoredDocument(
        registrationId,
        key,
        url,
        filename,
        documentMeta[key]
      );
    } catch (err) {
      if (showToast) {
        showToast(err?.message || "Failed to open document", "error");
      }
    } finally {
      setOpeningKey("");
    }
  }

  return (
    <div className="form-shell">
      <div className="glass">
        <h3>Required Documents</h3>
        <p className="muted">
          Upload supporting documents in PDF, PNG, or JPG format (maximum 5MB
          per file).
        </p>

        <div className="form-grid">
          {DOCUMENT_CARDS.map((card) => {
            const url = documents[card.key];
            const filename = documentNames[card.key] || "Uploaded document";
            const progress = uploadProgress[card.key];
            const isUploading = progress !== undefined;
            const errorMsg = cardErrors[card.key];

            return (
              <div key={card.key} className="upload-card">
                <div className="row between">
                  <div className="row">
                    <span className="upload-icon">{card.icon}</span>
                    <strong>{card.label}</strong>
                  </div>
                  {url ? (
                    <span className="badge ok">Uploaded</span>
                  ) : (
                    <span className="badge bad">Missing</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor={`upload-${card.key}`}>
                    Choose file (.pdf, .png, .jpg, .jpeg)
                  </label>
                  <input
                    id={`upload-${card.key}`}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    disabled={isUploading}
                    onChange={(e) => handleFileSelect(card.key, e)}
                  />
                </div>

                {isUploading && (
                  <div>
                    <small className="muted">Uploading... {progress}%</small>
                    <div className="progress">
                      <div style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                )}

                {url && !isUploading && (
                  <div className="row between">
                    <small className="muted">{filename}</small>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={openingKey === card.key}
                      onClick={() => handleDownload(card.key, url, filename)}
                    >
                      {openingKey === card.key ? "Opening..." : "Download"}
                    </button>
                  </div>
                )}

                {errorMsg && <p className="err">{errorMsg}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
