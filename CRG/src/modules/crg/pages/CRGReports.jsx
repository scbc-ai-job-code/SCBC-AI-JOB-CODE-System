import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { CRG_BASE, DOC_TYPES, PAYMENT_STATUS, ROLES, STATUS_LIST } from '../constants.js';
import useCRGApplications from '../hooks/useCRGApplications.js';
import useCRGUser from '../hooks/useCRGUser.js';
import { calcTotal, formatLKR } from '../utils/fees.js';

const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export default function CRGReports() {
  const user = useCRGUser();
  const { apps, loading, error } = useCRGApplications(user);
  const isAdmin = user?.role === ROLES.ADMIN;

  const report = useMemo(() => {
    const byStatus = Object.fromEntries(STATUS_LIST.map((s) => [s, 0]));
    const byPayment = Object.fromEntries(PAYMENT_STATUS.map((p) => [p, { count: 0, amount: 0 }]));
    const byProvince = {};
    let totalAmount = 0;
    let docsComplete = 0;

    for (const a of apps) {
      if (a.status in byStatus) byStatus[a.status] += 1;
      const pStatus = PAYMENT_STATUS.includes(a.payment?.status) ? a.payment.status : 'Unpaid';
      const total = calcTotal(a.fees?.governmentFee, a.fees?.serviceFee);
      byPayment[pStatus].count += 1;
      byPayment[pStatus].amount += total;
      totalAmount += total;
      const prov = a.company?.province || 'Unspecified';
      byProvince[prov] = (byProvince[prov] || 0) + 1;
      const uploaded = DOC_TYPES.filter((d) => (a.documents?.[d.key] || []).length > 0).length;
      if (uploaded === DOC_TYPES.length) docsComplete += 1;
    }

    return { byStatus, byPayment, byProvince: Object.entries(byProvince).sort((a, b) => b[1] - a[1]), totalAmount, docsComplete };
  }, [apps]);

  const exportCsv = () => {
    const headers = ['RefNo', 'Client', 'CompanyName', 'Province', 'District', 'Status', 'GovFee', 'ServiceFee', 'TotalFee', 'PaymentStatus', 'PaymentDate', 'ReceiptNo', 'eROCRef', 'CompanyRegNo', 'BORef'];
    const lines = [
      headers.map(csvEscape).join(','),
      ...apps.map((a) => [
        a.refNo, a.client?.name, a.company?.names?.primary, a.company?.province, a.company?.district,
        a.status, a.fees?.governmentFee, a.fees?.serviceFee, calcTotal(a.fees?.governmentFee, a.fees?.serviceFee),
        a.payment?.status, a.payment?.date, a.payment?.receiptNo, a.erocReferenceNo, a.companyRegNo, a.boReferenceNo,
      ].map(csvEscape).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crg-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h4 className="mb-0">CRG Reports &amp; Summary</h4>
          <small className="text-muted">{isAdmin ? 'Firm-wide CRG registration analytics' : 'Summary of your CRG registrations'}</small>
        </div>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-outline-primary btn-sm" disabled={!apps.length} onClick={exportCsv}>Export CSV</button>
          <Link to={CRG_BASE} className="btn btn-outline-secondary btn-sm">Back to Dashboard</Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {loading ? (
        <div className="text-center py-5"><div className="spinner-border" role="status" /></div>
      ) : (
        <div className="row g-3">
          <div className="col-lg-6">
            <div className="card h-100">
              <div className="card-header"><strong>Workflow Status Breakdown</strong></div>
              <div className="card-body">
                {STATUS_LIST.map((s) => {
                  const n = report.byStatus[s] || 0;
                  const pct = apps.length ? Math.round((n / apps.length) * 100) : 0;
                  return (
                    <div className="mb-3" key={s}>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <StatusBadge status={s} />
                        <span className="small">{n} ({pct}%)</span>
                      </div>
                      <div className="progress" style={{ height: 6 }}><div className="progress-bar" style={{ width: `${pct}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card mb-3">
              <div className="card-header"><strong>Fee &amp; Payment Collection</strong></div>
              <div className="card-body">
                <div className="d-flex justify-content-between border-bottom pb-2 mb-2">
                  <span className="text-muted">Total Billed Across Applications</span>
                  <strong>{formatLKR(report.totalAmount)}</strong>
                </div>
                {PAYMENT_STATUS.map((p) => (
                  <div className="d-flex justify-content-between py-1" key={p}>
                    <span>{p} ({report.byPayment[p].count})</span>
                    <span>{formatLKR(report.byPayment[p].amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><strong>Readiness &amp; Province Distribution</strong></div>
              <div className="card-body">
                <div className="d-flex justify-content-between border-bottom pb-2 mb-2">
                  <span className="text-muted">Complete Document Sets (6/6)</span>
                  <strong>{report.docsComplete} / {apps.length}</strong>
                </div>
                {report.byProvince.length ? report.byProvince.map(([prov, count]) => (
                  <div className="d-flex justify-content-between py-1" key={prov}>
                    <span>{prov}</span>
                    <span className="badge bg-secondary">{count}</span>
                  </div>
                )) : <p className="text-muted mb-0">No application data yet.</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
