import { useEffect, useState } from 'react';
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import { DIVISIONS } from '../data/jobCodes.js';
import { CRP_URL } from '../config.js';
import { getActivity, whenText } from '../activity.js';

const P = {
  clip: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 2h6v4H9z" /><path d="M9 11h6" /><path d="M9 15h6" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  bank: <><path d="M3 21h18" /><path d="M5 21V8l7-5 7 5v13" /><path d="M9 21v-6h6v6" /></>,
  scale: <><path d="M12 3v18" /><path d="M5 21h14" /><path d="M3 7h18" /><path d="M6 7l-3 7a3 3 0 0 0 6 0z" /><path d="M18 7l-3 7a3 3 0 0 0 6 0z" /></>,
  chart: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  arrow: <><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>,
  chevron: <path d="M9 6l6 6-6 6" />,
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  check: <path d="M20 6L9 17l-5-5" />,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  star: <path d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z" />,
};
const Ico = ({ n, s = 24 }) => (
  <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
);

// Coloured pictures for the four number cards
const StatPic = {
  pending: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="#f5a31a" strokeWidth="3" /><path d="M12 6.5V12l3.8 2.2" fill="none" stroke="#f5a31a" strokeWidth="2.6" strokeLinecap="round" /></svg>,
  verified: <svg viewBox="0 0 24 24"><path d="M12 1.5l8.5 3.2v6.6c0 5.2-3.6 9.5-8.5 11.2-4.9-1.7-8.5-6-8.5-11.2V4.7z" fill="#16a34a" /><path d="M7.6 12.2l3 3 5.6-6.4" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  clients: <svg viewBox="0 0 24 24"><circle cx="12" cy="6.5" r="3.3" fill="#1aa37a" /><circle cx="4.6" cy="8.6" r="2.6" fill="#1aa37a" /><circle cx="19.4" cy="8.6" r="2.6" fill="#1aa37a" /><path d="M6 20v-3.2a6 6 0 0 1 12 0V20z" fill="#1aa37a" /><path d="M0.5 17.5v-1.3a4 4 0 0 1 4.1-3.8c-.9 1.1-1.4 2.5-1.4 4v1.1z" fill="#1aa37a" /><path d="M23.5 17.5v-1.3a4 4 0 0 0-4.1-3.8c.9 1.1 1.4 2.5 1.4 4v1.1z" fill="#1aa37a" /></svg>,
  staff: <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.4" fill="#6a3fd6" /><path d="M3.5 22v-2.2a6.5 6.5 0 0 1 6.5-6.5h4a6.5 6.5 0 0 1 6.5 6.5V22z" fill="#6a3fd6" /><rect x="8.5" y="17" width="7" height="5" rx="1" fill="#fff" opacity=".9" /></svg>,
};

const DIV_ICON = { legal: 'scale', tax: 'bank', assurance: 'chart' };
const ACT_ICON = { login: 'check', job: 'eye', sop: 'file', clients: 'users' };

// Counts documents in a Firestore collection. Shows a dash if reading is blocked or the name is wrong.
async function count(name, ...conds) {
  try {
    const ref = collection(db, name);
    const snap = await getCountFromServer(conds.length ? query(ref, ...conds) : ref);
    return snap.data().count;
  } catch {
    return '–';
  }
}

export default function Dashboard({ user }) {
  const [pending, setPending] = useState('…');
  const [verified, setVerified] = useState('…');
  const [clients, setClients] = useState('…');
  const [staff, setStaff] = useState('…');
  const [showAll, setShowAll] = useState(false);
  const activity = getActivity(user.uid);

  useEffect(() => {
    count('registrations', where('status', '==', 'Draft')).then(setPending);
    count('registrations', where('status', '!=', 'Draft')).then(setVerified);
    count('clients').then(setClients);
    count('users', where('active', '==', true)).then(setStaff);
  }, []);

  const quick = [
    { href: '#/jobs', icon: 'clip', label: 'Job Codes Overview' },
    { href: '#/sop', icon: 'file', label: 'SOP Access' },
    { href: '#/clients', icon: 'users', label: 'Client Details' },
    { href: CRP_URL, icon: 'bank', label: 'Company Registration', ext: true },
  ];
  const stats = [
    { pic: 'pending', label: 'Pending Documents', n: pending, href: '#/crp' },
    { pic: 'verified', label: 'Verified Documents', n: verified, href: '#/crp' },
    { pic: 'clients', label: 'Total Clients', n: clients, href: '#/clients' },
    { pic: 'staff', label: 'Active Staff', n: staff, href: user.role === 'admin' ? '#/staff' : null },
  ];

  return (
    <div className="dash">
      <div className="dash-quote">
        <p>“Dream Big, Achieve More”</p>
        <span>— Matrix Team</span>
      </div>

      <div className="dash-stats">
        {stats.map((s) => {
          const body = (
            <>
              <span className="dash-ico">{StatPic[s.pic]}</span>
              <div><span className="lbl">{s.label}</span><b>{s.n}</b></div>
              {s.href && <span className="go"><Ico n="arrow" s={18} /></span>}
            </>
          );
          return s.href
            ? <a key={s.label} className="dash-stat" href={s.href}>{body}</a>
            : <div key={s.label} className="dash-stat">{body}</div>;
        })}
      </div>

      <div className="dash-main">
        <div className="dash-left">
          <section className="dash-panel">
            <h3><span className="t-star"><Ico n="star" s={26} /></span> Quick Access</h3>
            <div className="dash-grid">
              {quick.map((q) => (
                <a key={q.label} className="dash-card" href={q.href}
                  {...(q.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  <Ico n={q.icon} s={34} />
                  <span>{q.label}</span>
                  <span className="go"><Ico n="arrow" s={18} /></span>
                </a>
              ))}
            </div>
          </section>

          <section className="dash-panel">
            <h3><span className="t-blue"><Ico n="chart" s={26} /></span> Job Code Categories</h3>
            <div className="dash-grid cats">
              {DIVISIONS.map((d) => (
                <a key={d.id} className="dash-cat" href={`#/jobs/${d.codes.find((c) => c !== 'CRP')}`}>
                  <span className="cat-ico"><Ico n={DIV_ICON[d.id]} s={34} /></span>
                  <span className="cat-name">{d.name}<small>{d.codes.length} Codes</small></span>
                  <Ico n="chevron" s={20} />
                </a>
              ))}
            </div>
          </section>
        </div>

        <section className="dash-panel dash-activity" id="recent-activity">
          <div className="head">
            <h3><span className="t-blue"><Ico n="clock" s={26} /></span> Recent Activity</h3>
            {activity.length > 4 && (
              <button className="viewall" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show less' : 'View All'} <Ico n="arrow" s={16} />
              </button>
            )}
          </div>
          {!activity.length && <p className="muted">No activity yet.</p>}
          <ul>
            {activity.slice(0, showAll ? 12 : 4).map((a, i) => (
              <li key={a.ts + '-' + i}>
                <span className={'act-ico k-' + a.kind}><Ico n={ACT_ICON[a.kind] || 'check'} s={18} /></span>
                <div><b>{a.text}</b><small>{whenText(a.ts)}</small></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}