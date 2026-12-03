import { useEffect, useState } from 'react';
import jobs from '../data/jobCodes.json';
import { CRP_URL } from '../config.js';

export default function Jobs({ user, code }) {
  const [sopUrl, setSopUrl] = useState(undefined);
  const job = jobs.find((j) => j.code === code);

  // CRP is Santhiya's own system: open it in a new tab and return to the dashboard.
  // The same applies when someone lands directly on #/jobs/CRP.
  useEffect(() => {
    if (code === 'CRP') {
      window.open(CRP_URL, '_blank');
      window.location.hash = '/';
      return;
    }
    if (!job) window.location.hash = '/';
  }, [code, job]);

  useEffect(() => {
    setSopUrl(undefined);
  }, [code]);

  if (code === 'CRP') {
    return (
      <div className="jobs-page jobs-crp">
        <p>Opening Santhiya's CRP system in a new tab&hellip;</p>
      </div>
    );
  }

  if (!job) return null;

  const path = `/sops/${encodeURIComponent(code)}.pdf`;

  useEffect(() => {
    // The dev server and hosting return index.html for missing files, so check that this is really a PDF.
    fetch(path, { method: 'HEAD' })
      .then((r) => setSopUrl(r.ok && (r.headers.get('content-type') || '').includes('pdf') ? path : null))
      .catch(() => setSopUrl(null));
  }, [path]);

  return (
    <div className="jobs-page">
      <header className="jobs-header">
        <div className="jobs-info">
          <span className="jobs-code">{code}</span>
          <h1 className="jobs-name">{job.name}</h1>
          <p className="jobs-division">{job.division}</p>
        </div>
        {sopUrl ? (
          <a href={sopUrl} target="_blank" rel="noopener noreferrer" className="jobs-sop-btn">
            Open SOP in new tab
          </a>
        ) : (
          <button className="jobs-sop-btn" disabled>Open SOP in new tab</button>
        )}
      </header>
      <div className="jobs-viewer">
        {sopUrl === undefined && <p className="jobs-muted">Loading SOP&hellip;</p>}
        {sopUrl === null && (
          <div className="jobs-card jobs-missing">
            <p>SOP for {code} has not been uploaded yet.</p>
          </div>
        )}
        {sopUrl && <iframe className="jobs-frame" title={`SOP for ${code}`} src={sopUrl} />}
      </div>
    </div>
  );
}
