import DocumentUploader from '../components/DocumentUploader.jsx';
import { DOC_TYPES } from '../constants.js';

export default function Step5Documents({ form, errors, disabled, appId, user, onDocumentsChange, ensureApplication }) {
  return (
    <>
      <h5 className="mb-3">Document upload</h5>
      <p className="text-muted">Upload clear scans. Files are saved immediately and are visible only to you and the admin.</p>
      {DOC_TYPES.map((d) => (
        <DocumentUploader key={d.key} docType={d.key} label={d.label} multiple={d.multiple} items={form.documents?.[d.key] || []}
          appId={appId} user={user} disabled={disabled} error={errors[`documents.${d.key}`]}
          ensureApplication={ensureApplication}
          onChange={(items) => onDocumentsChange({ ...form.documents, [d.key]: items })} />
      ))}
    </>
  );
}
