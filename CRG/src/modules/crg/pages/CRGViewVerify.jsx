import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import AdminReviewPanel from '../components/AdminReviewPanel.jsx';
import { DetailRow, DetailSection } from '../components/DetailSection.jsx';
import DocumentPreviewModal, { downloadStoredFile } from '../components/DocumentPreviewModal.jsx';
import HistoryTimeline from '../components/HistoryTimeline.jsx';
import PaymentPanel from '../components/PaymentPanel.jsx';
import { PaymentBadge, StatusBadge } from '../components/StatusBadge.jsx';
import TrackingPanel from '../components/TrackingPanel.jsx';
import { CRG_BASE, DOC_TYPES, STATUS } from '../constants.js';
import useCRGApplication from '../hooks/useCRGApplication.js';
import useCRGUser from '../hooks/useCRGUser.js';
import { deleteDraftApplication } from '../services/crgService.js';
import { formatLKR } from '../utils/fees.js';
import { formatDate, formatDateTime } from '../utils/format.js';
import { canAdminReview, canDeleteDraft, canEditForm, canView } from '../utils/workflow.js';

// One page for both roles: Admin verifies / returns, Staff (owner) edits, records eROC & BO references, updates payment.
export default function CRGViewVerify() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const user = useCRGUser();
  const { app, history, loading, error } = useCRGApplication(id);
  const [previewFile, setPreviewFile] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  if (loading) return <div className="text-center py-5"><div className="spinner-border" role="status" /></div>;
  if (error) return <div className="alert alert-danger m-3">{error} <Link to={CRG_BASE}>Back to dashboard</Link></div>;
  if (!app) return <div className="alert alert-warning m-3">Application not found. <Link to={CRG_BASE}>Back to dashboard</Link></div>;
  if (!canView(app, user)) return <div className="alert alert-danger m-3">You do not have access to this application.</div>;

  const handleDeleteDraft = async () => {
    if (!window.confirm(`Delete draft application ${app.refNo}? This cannot be undone.`)) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteDraftApplication(app, user);
      navigate(CRG_BASE, { replace: true });
    } catch (e) {
      setDeleteError(e.message || 'Could not delete draft.');
      setDeleting(false);
    }
  };

  const hasTracking = app.erocReferenceNo || app.companyRegNo || app.boReferenceNo;
  return (
    <div className="container-fluid py-3">
      {location.state?.message && <div className="alert alert-success">{location.state.message}</div>}
      {deleteError && <div className="alert alert-danger">{deleteError}</div>}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h4 className="mb-1">{app.refNo} <StatusBadge status={app.status} /></h4>
          <small className="text-muted">{app.company?.names?.primary} | Created by {app.createdByName} on {formatDate(app.createdAt)}</small>
        </div>
        <div className="d-flex gap-2">
          {canEditForm(app, user) && <Link to={`${CRG_BASE}/${app.id}/edit`} className="btn btn-primary">{app.status === STATUS.CORRECTION ? 'Correct & Resubmit' : 'Edit'}</Link>}
          {canDeleteDraft(app, user) && (
            <button type="button" className="btn btn-outline-danger" disabled={deleting} onClick={handleDeleteDraft}>
              {deleting ? 'Deleting...' : 'Delete Draft'}
            </button>
          )}
          <Link to={CRG_BASE} className="btn btn-outline-secondary">Back</Link>
        </div>
      </div>

      {app.status === STATUS.CORRECTION && app.correctionRemarks && (
        <div className="alert alert-warning"><strong>Correction required:</strong> {app.correctionRemarks}</div>
      )}

      {canAdminReview(app, user) && <AdminReviewPanel app={app} user={user} />}
      <TrackingPanel key={app.status} app={app} user={user} />

      <div className="row">
        <div className="col-lg-8">
          <DetailSection title="Client & Company">
            <DetailRow label="Client Name" value={app.client?.name} /><DetailRow label="NIC / Passport" value={app.client?.idNo} />
            <DetailRow label="Phone" value={app.client?.phone} /><DetailRow label="Email" value={app.client?.email} />
            <hr />
            <DetailRow label="Primary Name" value={app.company?.names?.primary} /><DetailRow label="Alternative 1" value={app.company?.names?.alt1} />
            <DetailRow label="Alternative 2" value={app.company?.names?.alt2} />
            <DetailRow label="Guarantee Objectives" value={app.company?.objectives} />
            <DetailRow label="Registered Address" value={app.company?.registeredAddress} />
            <DetailRow label="District" value={app.company?.district} />
            <DetailRow label="Province" value={app.company?.province} />
          </DetailSection>

          <DetailSection title={`Members (${app.members?.length || 0})`}>
            <div className="table-responsive"><table className="table table-sm mb-0">
              <thead><tr><th>Name</th><th>NIC / Passport</th><th>Address</th><th>Phone</th><th className="text-end">Guarantee (LKR)</th></tr></thead>
              <tbody>{(app.members || []).map((m, i) => <tr key={`${m.idNo}-${i}`}><td>{m.name}</td><td>{m.idNo}</td><td>{m.address}</td><td>{m.phone}</td><td className="text-end">{formatLKR(m.guaranteeAmount)}</td></tr>)}</tbody>
            </table></div>
          </DetailSection>

          <DetailSection title={`Directors (${app.directors?.length || 0}) & Secretary`}>
            <div className="table-responsive"><table className="table table-sm">
              <thead><tr><th>Name</th><th>NIC / Passport</th><th>Address</th><th>Email</th><th>Phone</th><th>Consent</th></tr></thead>
              <tbody>{(app.directors || []).map((d, i) => <tr key={`${d.idNo}-${i}`}><td>{d.name}</td><td>{d.idNo}</td><td>{d.address}</td><td>{d.email}</td><td>{d.phone}</td><td>{d.consent ? 'Yes' : 'No'}</td></tr>)}</tbody>
            </table></div>
            <DetailRow label="Secretary" value={app.secretary?.name} /><DetailRow label="Registration No / NIC" value={app.secretary?.regNo} />
            <DetailRow label="Address" value={app.secretary?.address} /><DetailRow label="Contact" value={app.secretary?.contact} />
          </DetailSection>

          <DetailSection title={`Beneficial Owners (${app.beneficialOwners?.length || 0})`}>
            <div className="table-responsive"><table className="table table-sm mb-0">
              <thead><tr><th>Name</th><th>NIC / Passport</th><th>Nationality</th><th>Address</th><th>Nature of Control</th></tr></thead>
              <tbody>{(app.beneficialOwners || []).map((b, i) => <tr key={`${b.idNo}-${i}`}><td>{b.name}</td><td>{b.idNo}</td><td>{b.nationality}</td><td>{b.address}</td><td>{b.natureOfControl}</td></tr>)}</tbody>
            </table></div>
          </DetailSection>

          <DetailSection title="Documents">
            {DOC_TYPES.map((d) => {
              const files = app.documents?.[d.key] || [];
              return (
                <div className="row mb-2 align-items-center" key={d.key}>
                  <div className="col-sm-4 text-muted">{d.label}</div>
                  <div className="col-sm-8">
                    {files.length ? files.map((f) => (
                      <div key={f.path} className="d-flex align-items-center flex-wrap gap-2 mb-1">
                        <button type="button" className="btn btn-link p-0 text-start text-truncate" onClick={() => setPreviewFile(f)}>{f.name}</button>
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPreviewFile(f)}>Preview</button>
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => downloadStoredFile(f)}>Download</button>
                      </div>
                    )) : <span className="text-danger">Missing</span>}
                  </div>
                </div>
              );
            })}
          </DetailSection>
        </div>

        <div className="col-lg-4">
          <DetailSection title="Fee & Payment">
            <DetailRow label="Government Fee" value={formatLKR(app.fees?.governmentFee)} /><DetailRow label="Service Fee" value={formatLKR(app.fees?.serviceFee)} />
            <DetailRow label="Total" value={<strong>{formatLKR(app.fees?.total)}</strong>} />
            <DetailRow label="Status" value={<PaymentBadge status={app.payment?.status} />} />
            <DetailRow label="Payment Date" value={app.payment?.date} /><DetailRow label="Receipt / Reference No" value={app.payment?.receiptNo} />
          </DetailSection>
          <PaymentPanel app={app} user={user} />

          {hasTracking && (
            <DetailSection title="External Tracking">
              <DetailRow label="eROC Reference No" value={app.erocReferenceNo} /><DetailRow label="eROC Submitted" value={app.erocSubmittedDate} />
              <DetailRow label="Company Reg No" value={app.companyRegNo} />
              <DetailRow label="BO Reference No" value={app.boReferenceNo} /><DetailRow label="BO Submitted" value={app.boSubmittedDate} />
            </DetailSection>
          )}
          {app.verifiedByName && <DetailSection title="Verification"><DetailRow label="Verified by" value={app.verifiedByName} /><DetailRow label="Verified on" value={formatDateTime(app.verifiedAt)} /></DetailSection>}
          <DetailSection title="Status History"><HistoryTimeline history={history} /></DetailSection>
        </div>
      </div>
      <DocumentPreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
}
