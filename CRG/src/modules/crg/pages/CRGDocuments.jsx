import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import DocumentPreviewModal, { downloadStoredFile } from '../components/DocumentPreviewModal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { CRG_BASE, DOC_TYPES, ROLES } from '../constants.js';
import useCRGApplications from '../hooks/useCRGApplications.js';
import useCRGUser from '../hooks/useCRGUser.js';
import { canEditForm } from '../utils/workflow.js';

export default function CRGDocuments() {
  const user = useCRGUser();
  const { apps, loading, error } = useCRGApplications(user);
  const [search, setSearch] = useState('');
  const [docFilter, setDocFilter] = useState('all');
  const [previewFile, setPreviewFile] = useState(null);
  const isAdmin = user?.role === ROLES.ADMIN;

  const stats = useMemo(() => {
    let complete = 0;
    let incomplete = 0;
    for (const a of apps) {
      const uploadedTypes = DOC_TYPES.filter((d) => (a.documents?.[d.key] || []).length > 0).length;
      if (uploadedTypes === DOC_TYPES.length) complete += 1;
      else incomplete += 1;
    }
    return { total: apps.length, complete, incomplete };
  }, [apps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      const uploadedTypes = DOC_TYPES.filter((d) => (a.documents?.[d.key] || []).length > 0).length;
      if (docFilter === 'complete' && uploadedTypes !== DOC_TYPES.length) return false;
      if (docFilter === 'incomplete' && uploadedTypes === DOC_TYPES.length) return false;
      if (!q) return true;
      return [a.refNo, a.client?.name, a.company?.names?.primary].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [apps, docFilter, search]);

  return (
    <div className="container-fluid py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h4 className="mb-0">CRG Documents</h4>
          <small className="text-muted">{isAdmin ? 'All application document checklists across staff' : 'Your application document checklists'}</small>
        </div>
        <Link to={CRG_BASE} className="btn btn-outline-secondary btn-sm">Back to Dashboard</Link>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4"><div className="card border-primary h-100"><div className="card-body"><div className="text-muted small">Total Applications</div><div className="display-6 text-primary">{stats.total}</div></div></div></div>
        <div className="col-md-4"><div className="card border-success h-100"><div className="card-body"><div className="text-muted small">Complete (6 / 6 Doc Types)</div><div className="display-6 text-success">{stats.complete}</div></div></div></div>
        <div className="col-md-4"><div className="card border-warning h-100"><div className="card-body"><div className="text-muted small">Missing Documents</div><div className="display-6 text-warning">{stats.incomplete}</div></div></div></div>
      </div>

      <div className="card">
        <div className="card-body">
          <div className="row g-2 mb-3">
            <div className="col-md-6">
              <input className="form-control" placeholder="Search by client, company name or Ref ID" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search documents" />
            </div>
            <div className="col-md-4">
              <select className="form-select" value={docFilter} onChange={(e) => setDocFilter(e.target.value)} aria-label="Filter by document status">
                <option value="all">All document statuses</option>
                <option value="complete">Complete (6/6)</option>
                <option value="incomplete">Missing documents</option>
              </select>
            </div>
            <div className="col-md-2 d-grid">
              <button type="button" className="btn btn-outline-secondary" onClick={() => { setSearch(''); setDocFilter('all'); }}>Clear</button>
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
                    <th>Company / Client</th>
                    <th>Status</th>
                    <th>Required Documents (6)</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => {
                    const count = DOC_TYPES.filter((d) => (a.documents?.[d.key] || []).length > 0).length;
                    return (
                      <tr key={a.id}>
                        <td><Link to={`${CRG_BASE}/${a.id}`}>{a.refNo}</Link></td>
                        <td>
                          <div>{a.company?.names?.primary || '-'}</div>
                          <small className="text-muted">{a.client?.name}</small>
                        </td>
                        <td><StatusBadge status={a.status} /></td>
                        <td>
                          <div className="d-flex flex-wrap gap-1 mb-1">
                            {DOC_TYPES.map((d) => {
                              const files = a.documents?.[d.key] || [];
                              return files.length ? (
                                <button key={d.key} type="button" className="btn btn-sm btn-outline-success py-0 px-2"
                                  onClick={() => setPreviewFile(files[0])} title={`Preview ${d.label}`}>
                                  {d.label} ({files.length})
                                </button>
                              ) : (
                                <span key={d.key} className="badge bg-secondary-subtle text-secondary-emphasis">{d.label}: Missing</span>
                              );
                            })}
                          </div>
                          <small className="text-muted">{count} / {DOC_TYPES.length} categories uploaded</small>
                        </td>
                        <td className="text-end text-nowrap">
                          {DOC_TYPES.some((d) => (a.documents?.[d.key] || []).length > 0) && (
                            <button type="button" className="btn btn-sm btn-outline-primary me-1"
                              onClick={() => {
                                const firstFile = DOC_TYPES.flatMap((d) => a.documents?.[d.key] || [])[0];
                                if (firstFile) downloadStoredFile(firstFile);
                              }}>Download Latest</button>
                          )}
                          <Link to={`${CRG_BASE}/${a.id}`} className="btn btn-sm btn-outline-secondary me-1">View</Link>
                          {canEditForm(a, user) && <Link to={`${CRG_BASE}/${a.id}/edit`} className="btn btn-sm btn-outline-warning">Upload</Link>}
                        </td>
                      </tr>
                    );
                  })}
                  {!filtered.length && <tr><td colSpan={5} className="text-center text-muted py-4">No matching applications found.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      <DocumentPreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
}
