import { useEffect, useState } from 'react';
import jobs from '../data/jobCodes.json';

export default function Jobs({ user, code }) {
  const [q, setQ] = useState('');
  const job = jobs.find((j) => j.code === code) || jobs[0];
  const shown = jobs.filter((j) => (j.code + ' ' + j.name).toLowerCase().includes(q.trim().toLowerCase()));
  const divisions = [...new Set(shown.map((j) => j.division))];

  return (
    <div className="portal">
      <aside>
        <input type="search" placeholder="Search code or name" aria-label="Search job codes" value={q} onChange={(e) => setQ(e.target.value)} />
        {!shown.length && <p className="muted">No job code matches your search.</p>}
        {divisions.map((d) => (
          <div key={d}>
            <h4>{d}</h4>
            {shown.filter((j) => j.division === d).map((j) => (
              <a key={j.code} href={`#/jobs/${j.code}`} className={j.code === job.code ? 'item active' : 'item'}><b>{j.code}</b><span>{j.name}</span></a>
            ))}
          </div>
        ))}
      </aside>
      <div className="content">
        <p className="big">{job.code}</p>
        <h2>{job.name}</h2>
        <p className="muted">{job.division}</p>
        {job.code === 'CRP' && <p><a className="btn gold" href="#/crp">Open company registration</a></p>}
        <Sop key={job.code} code={job.code} />
      </div>
    </div>
  );
}

function Sop({ code }) {
  const [url, setUrl] = useState(undefined);
  const path = `/sops/${encodeURIComponent(code)}.pdf`;

  useEffect(() => {
    // The dev server and hosting return index.html for missing files, so check that this is really a PDF.
    fetch(path, { method: 'HEAD' })
      .then((r) => setUrl(r.ok && (r.headers.get('content-type') || '').includes('pdf') ? path : null))
      .catch(() => setUrl(null));
  }, []);

  return (
    <div className="card">
      {url === undefined && <p>Loading SOP...</p>}
      {url === null && <p>SOP for {code} has not been added yet.</p>}
      {url && <>
        <p><a className="btn gold" href={url} target="_blank" rel="noopener noreferrer">Open SOP in new tab</a></p>
        <iframe title={`SOP for ${code}`} src={url} />
      </>}
    </div>
  );
}