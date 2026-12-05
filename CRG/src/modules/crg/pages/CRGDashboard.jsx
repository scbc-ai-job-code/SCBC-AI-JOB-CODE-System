import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import KpiCards from '../components/KpiCards.jsx';
import { PaymentBadge, StatusBadge } from '../components/StatusBadge.jsx';
import { CRG_BASE, ROLES, STATUS, STATUS_LIST } from '../constants.js';
import useCRGApplications from '../hooks/useCRGApplications.js';
import useCRGUser from '../hooks/useCRGUser.js';
import { formatDate } from '../utils/format.js';
import { canCreate, canEditForm } from '../utils/workflow.js';

const PAGE_SIZE = 10;

const PRESET_CONFIG = {
  dashboard: {
    title: 'CRG - Company Limited by Guarantee',
    subtitleAdmin: 'All applications from all staff',
    subtitleStaff: 'Your applications',
    defaultStatus: '',
    statuses: null,
    showKpis: true,
    showStatusFilter: true,
  },
  all: {
    title: 'All CRG Applications',
    subtitleAdmin: 'Complete list across all staff',
    subtitleStaff: 'All applications created by you',
    defaultStatus: '',
    statuses: null,
    showKpis: false,
    showStatusFilter: true,
  },
  pending: {
    title: 'Pending Verification',
    subtitleAdmin: 'Applications awaiting admin review and approval',
    subtitleStaff: 'Your applications submitted for admin verification',
    defaultStatus: STATUS.PENDING,
    statuses: [STATUS.PENDING],
    showKpis: false,
    showStatusFilter: false,
  },
  corrections: {
    title: 'Corrections Required',
    subtitleAdmin: 'Applications returned to staff for correction',
    subtitleStaff: 'Applications requiring your updates and resubmission',
    defaultStatus: STATUS.CORRECTION,
    statuses: [STATUS.CORRECTION],
    showKpis: false,
    showStatusFilter: false,
  },
  eroc: {
    title: 'eROC Submission',
    subtitleAdmin: 'Applications approved for eROC or awaiting ROC approval',
    subtitleStaff: 'Record manual eROC submission references and Company Registration numbers',
    defaultStatus: '',
    statuses: [STATUS.READY, STATUS.SUBMITTED],
    showKpis: false,
    showStatusFilter: true,
  },
  bo: {
    title: 'BO Submission',
    subtitleAdmin: 'Applications pending Beneficial Ownership (BO) portal filing',
    subtitleStaff: 'Record manual BO submission reference numbers and dates',
    defaultStatus: STATUS.PENDING_BO,
    statuses: [STATUS.PENDING_BO],
    showKpis: false,
    showStatusFilter: false,
  },
};

export default function CRGDashboard({ preset = 'dashboard' }) {
  const user = useCRGUser();
  const { apps, loading, error } = useCRGApplications(user);
  const cfg = PRESET_CONFIG[preset] || PRESET_CONFIG.dashboard;
  const [status, setStatus] = useState(cfg.defaultStatus);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const isAdmin = user?.role === ROLES.ADMIN;

  useEffect(() => {
    setStatus(cfg.defaultStatus);
    setPage(1);
  }, [preset, cfg.defaultStatus]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (cfg.statuses && !cfg.statuses.includes(a.status)) return false;
      if (status && a.status !== status) return false;
      if (!q) return true;
      return [
        a.refNo, a.client?.name, a.company?.names?.primary, a.company?.names?.alt1, a.company?.names?.alt2,
        a.erocReferenceNo, a.companyRegNo, a.boReferenceNo,
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [apps, cfg.statuses, status, search]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const filterOptions = cfg.statuses || STATUS_LIST;
  const showTrackingCol = preset === 'eroc' || preset === 'bo';
  const showRemarksCol = preset === 'corrections';
  const extraCols = (isAdmin ? 1 : 0) + (showTrackingCol ? 1 : 0) + (showRemarksCol ? 1 : 0);

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h4 className="mb-0">{cfg.title}</h4>
          <small className="text-muted">{isAdmin ? cfg.subtitleAdmin : cfg.subtitleStaff}</small>
        </div>
        {canCreate(user) && <Link to={`${CRG_BASE}/new`} className="btn btn-primary">+ New CRG Application</Link>}
      </div>

      {cfg.showKpis && <KpiCards apps={apps} />}

      <div className="card">
        <div className="card-body">
          <div className="row g-2 mb-3">
            <div className={cfg.showStatusFilter ? 'col-md-6' : 'col-md-10'}>
              <input className="form-control" placeholder="Search by client, company name or Ref ID" value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search" />
            </div>
            {cfg.showStatusFilter && (
              <div className="col-md-4">
                <select className="form-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
                  <option value="">All statuses</option>
                  {filterOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}
            <div className="col-md-2 d-grid">
              <button type="button" className="btn btn-outline-secondary"
                onClick={() => { setSearch(''); setStatus(cfg.defaultStatus); setPage(1); }}>Clear</button>
            </div>
          </div>

          {error && <div className="alert alert-danger">{error}</div>}
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border" role="status"><span className="visually-hidden">Loading...</span></div></div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Client</th>
                    <th>Proposed Company Name</th>
                    <th>Status</th>
                    {showTrackingCol && <th>External Reference</th>}
                    {showRemarksCol && <th>Correction Remarks</th>}
                    <th>Payment</th>
                    {isAdmin && <th>Created By</th>}
                    <th>Created</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.id}>
                      <td><Link to={`${CRG_BASE}/${a.id}`}>{a.refNo}</Link></td>
                      <td>{a.client?.name}</td>
                      <td>{a.company?.names?.primary}</td>
                      <td><StatusBadge status={a.status} /></td>
                      {showTrackingCol && (
                        <td className="small">
                          {preset === 'eroc'
                            ? (a.erocReferenceNo ? `${a.erocReferenceNo} (${a.erocSubmittedDate || '-'})` : 'Awaiting eROC ref')
                            : (a.companyRegNo ? `ROC: ${a.companyRegNo}` : 'Awaiting BO ref')}
                        </td>
                      )}
                      {showRemarksCol && (
                        <td className="small text-warning-emphasis" style={{ maxWidth: 260 }}>{a.correctionRemarks || '-'}</td>
                      )}
                      <td><PaymentBadge status={a.payment?.status} /></td>
                      {isAdmin && <td>{a.createdByName}</td>}
                      <td>{formatDate(a.createdAt)}</td>
                      <td className="text-end text-nowrap">
                        <Link to={`${CRG_BASE}/${a.id}`} className="btn btn-sm btn-outline-primary me-1">
                          {isAdmin && a.status === STATUS.PENDING ? 'Verify' : 'View'}
                        </Link>
                        {canEditForm(a, user) && (
                          <Link to={`${CRG_BASE}/${a.id}/edit`} className="btn btn-sm btn-outline-secondary">
                            {a.status === STATUS.CORRECTION ? 'Correct' : 'Edit'}
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!rows.length && (
                    <tr>
                      <td colSpan={7 + extraCols} className="text-center text-muted py-4">
                        {apps.length ? 'No applications match this view or filter.' : 'No CRG applications yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {pages > 1 && (
            <div className="d-flex justify-content-between align-items-center">
              <small className="text-muted">{filtered.length} application(s)</small>
              <div className="btn-group">
                <button className="btn btn-outline-secondary btn-sm" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
                <button className="btn btn-outline-secondary btn-sm" disabled>{current} / {pages}</button>
                <button className="btn btn-outline-secondary btn-sm" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
