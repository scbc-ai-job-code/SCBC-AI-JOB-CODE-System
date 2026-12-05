import { useState } from 'react';
import { reviewApplication } from '../services/crgService.js';

// Admin verification: both checklist boxes must be ticked to approve; returning for correction needs remarks.
export default function AdminReviewPanel({ app, user }) {
  const [detailsOk, setDetailsOk] = useState(false);
  const [docsOk, setDocsOk] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const act = async (decision) => {
    setBusy(true); setError('');
    try { await reviewApplication(app, user, decision, remarks); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="card border-warning mb-3">
      <div className="card-header bg-warning-subtle"><strong>Verification (Admin)</strong></div>
      <div className="card-body">
        {error && <div className="alert alert-danger">{error}</div>}
        <div className="form-check"><input id="chkDetails" type="checkbox" className="form-check-input" checked={detailsOk} onChange={(e) => setDetailsOk(e.target.checked)} /><label htmlFor="chkDetails" className="form-check-label">I have verified the client, member, director, secretary and BO details</label></div>
        <div className="form-check mb-3"><input id="chkDocs" type="checkbox" className="form-check-input" checked={docsOk} onChange={(e) => setDocsOk(e.target.checked)} /><label htmlFor="chkDocs" className="form-check-label">I have verified all uploaded documents</label></div>
        <label htmlFor="remarks" className="form-label">Correction remarks (required when returning)</label>
        <textarea id="remarks" className="form-control mb-3" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Explain exactly what the staff member must correct" />
        <div className="d-flex gap-2 flex-wrap">
          <button type="button" className="btn btn-success" disabled={busy || !detailsOk || !docsOk} onClick={() => act('approve')}>Approve for eROC Submission</button>
          <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => act('reject')}>Return for Correction</button>
        </div>
      </div>
    </div>
  );
}
