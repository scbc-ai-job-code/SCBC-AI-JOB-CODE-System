import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { Empty, ErrorNote, Loading, PageHeader } from '../components/ui';
import { DOC_CATEGORIES, fmtDate } from '../utils/format';
import { downloadDoc, previewDoc } from '../utils/files';

export default function Documents() {
  const [search, setSearch] = useState(''); const [q, setQ] = useState(''); const [category, setCategory] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(search), 350); return () => clearTimeout(t); }, [search]);
  const { data, loading, error } = useAsync(() => api('listDocuments', { search: q, category }), [q, category]);
  return (
    <div className="page">
      <PageHeader title="Document management" sub="All supporting documents. Upload from within a filing (Step 6 or the 📎 on any invoice line)." />
      <div className="panel mb-3"><div className="pb row g-2"><div className="col-md-5"><input className="form-control" placeholder="Search file name" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="col-md-3"><select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div></div></div>
      <ErrorNote error={error} />
      <div className="panel">{loading && !data ? <Loading /> : !data?.documents.length ? <Empty>No documents found.</Empty> : (
        <div className="tscroll"><table className="dt"><thead><tr><th>File</th><th>Category</th><th>Customer / filing</th><th>Uploaded</th><th></th></tr></thead><tbody>
          {data.documents.map((d) => (<tr key={d.id}><td>{d.fileName}<div className="text-secondary" style={{ fontSize: 11 }}>{(d.size / 1024).toFixed(0)} KB</div></td><td>{DOC_CATEGORIES[d.category]}</td><td><Link to={`/filings/${d.filingId}`}>{d.customerName} · {d.periodLabel}</Link></td><td>{fmtDate(d.createdAt)} · {d.uploadedByName}</td>
            <td className="r text-nowrap"><button className="btn btn-ghost btn-sm me-1" onClick={() => previewDoc(d.id)}>Preview</button><button className="btn btn-ghost btn-sm" onClick={() => downloadDoc(d.id)}>Download</button></td></tr>))}
        </tbody></table></div>)}</div>
    </div>
  );
}
