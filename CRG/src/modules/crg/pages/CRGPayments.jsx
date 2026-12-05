import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PaymentBadge, StatusBadge } from '../components/StatusBadge.jsx';
import { CRG_BASE, PAYMENT_STATUS, ROLES } from '../constants.js';
import useCRGApplications from '../hooks/useCRGApplications.js';
import useCRGUser from '../hooks/useCRGUser.js';
import { calcTotal, formatLKR } from '../utils/fees.js';

export default function CRGPayments() {
  const user = useCRGUser();
  const { apps, loading, error } = useCRGApplications(user);
  const [search, setSearch] = useState('');
  const [payStatus, setPayStatus] = useState('');
  const isAdmin = user?.role === ROLES.ADMIN;

  const summary = useMemo(() => {
    let totalBilled = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;
    for (const a of apps) {
      totalBilled += calcTotal(a.fees?.governmentFee, a.fees?.serviceFee);
      const st = a.payment?.status || 'Unpaid';
      if (st === 'Paid') paidCount += 1;
      else if (st === 'Partial') partialCount += 1;
      else unpaidCount += 1;
    }
    return { totalBilled, paidCount, partialCount, unpaidCount };
  }, [apps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      const st = a.payment?.status || 'Unpaid';
      if (payStatus && st !== payStatus) return false;
      if (!q) return true;
      return [a.refNo, a.client?.name, a.company?.names?.primary, a.payment?.receiptNo]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [apps, payStatus, search]);

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h4 className="mb-0">CRG Fees &amp; Payments</h4>
          <small className="text-muted">{isAdmin ? 'Fee and payment overview across all staff applications' : 'Track and update payments for your applications'}</small>
        </div>
        <Link to={CRG_BASE} className="btn btn-outline-secondary btn-sm">Back to Dashboard</Link>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3"><div className="card border-primary h-100"><div className="card-body"><div className="text-muted small">Total Fee Value</div><div className="fs-4 fw-bold text-primary">{formatLKR(summary.totalBilled)}</div></div></div></div>
        <div className="col-6 col-lg-3"><div className="card border-success h-100"><div className="card-body"><div className="text-muted small">Paid</div><div className="display-6 text-success">{summary.paidCount}</div></div></div></div>
        <div className="col-6 col-lg-3"><div className="card border-warning h-100"><div className="card-body"><div className="text-muted small">Partial</div><div className="display-6 text-warning">{summary.partialCount}</div></div></div></div>
        <div className="col-6 col-lg-3"><div className="card border-secondary h-100"><div className="card-body"><div className="text-muted small">Unpaid</div><div className="display-6 text-secondary">{summary.unpaidCount}</div></div></div></div>
      </div>

      <div className="card">
        <div className="card-body">
          <div className="row g-2 mb-3">
            <div className="col-md-6">
              <input className="form-control" placeholder="Search by Ref ID, client, company or receipt no." value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search payments" />
            </div>
            <div className="col-md-4">
              <select className="form-select" value={payStatus} onChange={(e) => setPayStatus(e.target.value)} aria-label="Filter by payment status">
                <option value="">All payment statuses</option>
                {PAYMENT_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="col-md-2 d-grid">
              <button type="button" className="btn btn-outline-secondary" onClick={() => { setSearch(''); setPayStatus(''); }}>Clear</button>
            </div>
          </div>

          {error && <div className="alert alert-danger">{error}</div>}
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border" role="status" /></div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Client / Company</th>
                    <th>App Status</th>
                    <th className="text-end">Gov. Fee</th>
                    <th className="text-end">Service Fee</th>
                    <th className="text-end">Total</th>
                    <th>Payment</th>
                    <th>Date / Receipt</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => {
                    const total = calcTotal(a.fees?.governmentFee, a.fees?.serviceFee);
                    return (
                      <tr key={a.id}>
                        <td><Link to={`${CRG_BASE}/${a.id}`}>{a.refNo}</Link></td>
                        <td>
                          <div>{a.client?.name || '-'}</div>
                          <small className="text-muted">{a.company?.names?.primary}</small>
                        </td>
                        <td><StatusBadge status={a.status} /></td>
                        <td className="text-end">{formatLKR(a.fees?.governmentFee)}</td>
                        <td className="text-end">{formatLKR(a.fees?.serviceFee)}</td>
                        <td className="text-end fw-semibold">{formatLKR(total)}</td>
                        <td><PaymentBadge status={a.payment?.status} /></td>
                        <td className="small">
                          <div>{a.payment?.date || '-'}</div>
                          <small className="text-muted">{a.payment?.receiptNo || '-'}</small>
                        </td>
                        <td className="text-end">
                          <Link to={`${CRG_BASE}/${a.id}`} className="btn btn-sm btn-outline-primary">
                            {isAdmin ? 'View' : 'Update / View'}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  {!filtered.length && <tr><td colSpan={9} className="text-center text-muted py-4">No matching payment records.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
