import { useState } from 'react';
import { DIVISIONS } from '../data/jobCodes.js';
import { CRP_URL } from '../config.js';

const TOTAL = DIVISIONS.reduce((n, d) => n + d.codes.length, 0);

const P = {
  home: <><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></>,
  scale: <><path d="M12 3v18" /><path d="M5 21h14" /><path d="M3 7h18" /><path d="M6 7l-3 7a3 3 0 0 0 6 0z" /><path d="M18 7l-3 7a3 3 0 0 0 6 0z" /></>,
  bank: <><path d="M3 21h18" /><path d="M5 21V8l7-5 7 5v13" /><path d="M9 21v-6h6v6" /></>,
  chart: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></>,
  out: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></>,
  down: <path d="M6 9l6 6 6-6" />,
  right: <path d="M9 6l6 6-6 6" />,
};
const Ico = ({ n, s = 22 }) => (
  <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
);
const DIV_ICON = { legal: 'scale', tax: 'bank', assurance: 'chart' };

export default function Sidebar({ user, page, code, open, onClose, onLogout }) {
  const [jobsOpen, setJobsOpen] = useState(true);

  const link = (href, icon, label, active) => (
    <a className={'side-link' + (active ? ' active' : '')} href={href}>
      <Ico n={icon} /><span>{label}</span>
    </a>
  );

  return (
    <>
      {open && <div className="side-backdrop" onClick={onClose} />}
      <aside className={'sidebar' + (open ? ' open' : '')}>
        <nav className="side-nav" style={{ marginTop: '2vh' }}>
          {link('#/', 'home', 'Dashboard', page === '')}

          <button className={'side-link' + (page === 'jobs' ? ' active' : '')}
            onClick={() => setJobsOpen(!jobsOpen)}>
            <Ico n="scale" /><span>Job Codes ({TOTAL})</span>
            <span className="chev"><Ico n={jobsOpen ? 'down' : 'right'} s={18} /></span>
          </button>

          {jobsOpen && DIVISIONS.map((d, i) => (
            <div key={d.id} className="side-div">
              <div className="side-div-name">
                <Ico n={DIV_ICON[d.id]} s={18} />
                <span>{i + 1}. {d.name} ({d.codes.length})</span>
              </div>
              <div className="side-codes">
                {d.codes.map((c) => (
                  c === 'CRP'
                    // CRP is its own project: open it directly in a new tab
                    ? <a key={c} href={CRP_URL} target="_blank" rel="noopener noreferrer">{c}</a>
                    : <a key={c} href={`#/jobs/${c}`}
                        className={page === 'jobs' && code === c ? 'active' : ''}>{c}</a>
                ))}
              </div>
            </div>
          ))}

          {link('#/sop', 'file', 'SOP Access', page === 'sop')}
          {link('#/reports', 'chart', 'Reports', page === 'reports')}
          {user.role === 'admin' && link('#/staff', 'user', 'Staff', page === 'staff')}
        </nav>

        <div className="side-foot">
          {link('#/profile', 'user', 'Profile', page === 'profile')}
          <button className="side-link" onClick={onLogout}><Ico n="out" /><span>Logout</span></button>
        </div>
      </aside>
    </>
  );
}