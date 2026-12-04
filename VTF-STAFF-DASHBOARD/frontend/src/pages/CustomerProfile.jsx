import { Link, useParams } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { Empty, ErrorNote, Loading, PageHeader, StatusBadge } from '../components/ui';
import { DOC_CATEGORIES, VAT_STATUSES, fmtDate, money } from '../utils/format';
import { downloadDoc, previewDoc } from '../utils/files';

function FilingTable({ title, list }) {
  return (
    <div className="panel mb-3"><div className="ph">{title} <span>{list.length}</span></div>
      {!list.length ? <Empty>No {title.toLowerCase()}.</Empty> : <div className="tscroll"><table className="dt"><thead><tr><th>Period</th><th>Reference</th><th className="r">Taxable sales</th><th className="r">Output VAT</th><th className="r">Input VAT</th><th className="r">Net VAT</th><th>Status</th><th>Staff</th><th></th></tr></thead><tbody>
        {list.map((f) => (<tr key={f.id}><td>{f.periodLabel}{f.isAmendment && <span className="sbadge s-muted ms-1">Rev {f.revision}</span>}</td><td className="num">{f.reference}</td><td className="r num">{money(f.totals?.totalTaxableSales)}</td><td className="r num">{money(f.totals?.outputVat)}</td><td className="r num">{money(f.totals?.eligibleInputVat)}</td><td className="r num">{money(f.totals?.netVat)}</td><td><StatusBadge status={f.status} /></td><td>{f.assignedStaffName}</td><td className="r"><Link className="btn btn-ghost btn-sm" to={`/filings/${f.id}`}>Open</Link></td></tr>))}
      </tbody></table></div>}
    </div>
  );
}

export default function CustomerProfile() {
  const { id } = useParams();
  const c = useAsync(() => api('getCustomer', { id }), [id]);
  const f = useAsync(() => api('listFilings', { customerId: id }), [id]);
  const d = useAsync(() => api('listDocuments', { customerId: id }), [id]);
  if (c.loading) return <div className="page"><Loading /></div>;
  if (c.error) return <div className="page"><ErrorNote error={c.error} /></div>;
  const cu = c.data.customer, list = f.data?.filings || [];
  const sum = (k) => list.filter((x) => x.status !== 'amended').reduce((a, x) => a + (x.totals?.[k] || 0), 0);
  return (
    <div className="page">
      <PageHeader title={cu.name} sub={`TIN ${cu.tin} · ${cu.businessType}`}>
        <Link className="btn btn-ghost btn-sm" to={`/customers/${id}/edit`}>Edit customer</Link>
        <Link className="btn btn-accent btn-sm" to={`/filings/new?customerId=${id}`}>New VAT filing</Link>
      </PageHeader>
      <div className="dgrid2 mb-3">
        <div className="panel"><div className="ph">Customer details</div><div className="pb"><dl className="kv m-0">
          <dt>VAT number</dt><dd className="num">{cu.vatNumber || '—'}</dd><dt>VAT status</dt><dd>{VAT_STATUSES[cu.vatStatus]}</dd><dt>VAT reg. date</dt><dd>{fmtDate(cu.vatRegDate)}</dd>
          <dt>Taxable period</dt><dd>{cu.taxPeriodType === 'quarterly' ? `Quarterly (cycle ${cu.quarterCycle})` : 'Monthly'}</dd><dt>Phone</dt><dd>{cu.phone || '—'}</dd><dt>Email</dt><dd>{cu.email || '—'}</dd>
          <dt>Address</dt><dd>{cu.address || '—'}</dd><dt>Industry</dt><dd>{cu.industry || '—'}</dd><dt>Notes</dt><dd>{cu.notes || '—'}</dd><dt>Created</dt><dd>{fmtDate(cu.createdAt)} · {cu.createdByName}</dd><dt>Modified</dt><dd>{fmtDate(cu.updatedAt)} · {cu.updatedByName}</dd></dl></div></div>
        <div className="ledger" style={{ gridTemplateColumns: '1fr 1fr', alignSelf: 'start' }}>
          <a><small>Filing records</small><b>{list.length}</b></a><a><small>Output VAT (all)</small><b style={{ fontSize: 18 }}>{money(sum('outputVat'))}</b></a>
          <a><small>Eligible input VAT (all)</small><b style={{ fontSize: 18 }}>{money(sum('eligibleInputVat'))}</b></a><a><small>Net VAT (all)</small><b style={{ fontSize: 18 }}>{money(sum('netVat'))}</b></a>
        </div>
      </div>
      <div id="history" />
      {f.loading ? <Loading /> : <><FilingTable title="Monthly filings" list={list.filter((x) => x.periodType === 'monthly')} /><FilingTable title="Quarterly filings" list={list.filter((x) => x.periodType === 'quarterly')} /></>}
      <div className="panel"><div className="ph">Supporting documents</div>
        {!d.data?.documents.length ? <Empty>No documents uploaded.</Empty> : <div className="tscroll"><table className="dt"><thead><tr><th>File</th><th>Category</th><th>Filing</th><th>Uploaded</th><th></th></tr></thead><tbody>
          {d.data.documents.map((x) => (<tr key={x.id}><td>{x.fileName}</td><td>{DOC_CATEGORIES[x.category]}</td><td>{x.reference} · {x.periodLabel}</td><td>{fmtDate(x.createdAt)} · {x.uploadedByName}</td><td className="r text-nowrap"><button className="btn btn-ghost btn-sm me-1" onClick={() => previewDoc(x.id)}>Preview</button><button className="btn btn-ghost btn-sm" onClick={() => downloadDoc(x.id)}>Download</button></td></tr>))}
        </tbody></table></div>}
      </div>
    </div>
  );
}
