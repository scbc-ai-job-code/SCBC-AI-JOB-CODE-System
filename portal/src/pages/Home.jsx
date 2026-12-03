import { useEffect } from 'react';
import { CRP_URL } from '../config.js';
import LoginCard from './Login.jsx';
import { MARK } from '../brand.js';
import PHOENIX from '../logo.png';
import { WAVE_LINES } from '../waveLines.js';

// Fixed positions so the particles are the same on every visit.
const PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 11) % 100, top: (i * 53 + 7) % 100,
  size: 4 + (i % 4) * 3, dur: 15 + (i % 6), delay: -(i * 2.3), dx: ((i % 5) - 2) * 14,
}));

const Svg = ({ children, s = 24 }) => (
  <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export default function Home({ user, problem }) {
  useEffect(() => {
    document.body.classList.add('home-bg');
    return () => document.body.classList.remove('home-bg');
  }, []);

  return (
    <div className="mx">
      <div className="mx-bg" aria-hidden="true">
        <i className="w1" /><i className="w2" /><i className="w3" />
        {PARTICLES.map((p, k) => (
          <b key={k} style={{ left: `${p.left}%`, top: `${p.top}%`, width: p.size, height: p.size, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, '--dx': `${p.dx}px` }} />
        ))}
        <span className="mx-dots d1" />
        <svg className="mx-waveglow" viewBox="0 0 1672 941" preserveAspectRatio="none">
          {WAVE_LINES.map((d, i) => (
            <g key={i} style={{ '--dur': `${6 + (i * 1.7) % 5}s`, '--del': `${-((i * 2.3) % 7)}s` }}>
              <path className="wl0" d={d} pathLength="1000" />
              <path className="wl1" d={d} pathLength="1000" />
              <path className="wl2" d={d} pathLength="1000" />
              <path className="wl3" d={d} pathLength="1000" />
            </g>
          ))}
        </svg>
      </div>
      <div className="mx-mark" aria-hidden="true" style={{ '--mark': `url(${MARK})` }}><img src={MARK} alt="" /></div>

      <div className="mx-grid">
        <section className="mx-hero">
          <div className="mx-phoenix">
            <img src={PHOENIX} alt="Matrix" />
            <span className="phx-shine" />
            <span className="phx-shine b" />
            <i className="spk s1" /><i className="spk s2" /><i className="spk s3" />
          </div>
          <h1>
            <span className="mx-welcome">Welcome to</span>
            <span className="mx-title">Matrix</span>
          </h1>
          <p className="mx-tag"><span>Manage</span><b>•</b><span>Work</span><b>•</b><span>Grow</span></p>
          <p className="mx-desc">Manage job codes, SOPs, client details and company registration in one place.</p>
          <div className="mx-pills">
            <span><Svg s={20}><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></Svg>Job Codes</span>
            <span><Svg s={20}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></Svg>SOP Access</span>
            <span><Svg s={20}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Svg>Client Details</span>
          </div>
        </section>

        <div className="mx-side">
          {user ? (
            <div className="mx-card mx-welcome-card">
              <h2>Welcome back, {user.name}</h2>
              <p>Where would you like to go?</p>
              <a href="#/jobs">Job codes and SOPs</a>
              <a href="#/clients">Clients</a>
              <a href={CRP_URL} target="_blank" rel="noopener noreferrer">Company registration</a>
              {user.role === 'admin' && <a href="#/staff">Staff accounts</a>}
            </div>
          ) : <LoginCard problem={problem} />}
        </div>
      </div>
      <div className="mx-pager" aria-hidden="true"><span /><span className="on" /><span /><span /></div>
    </div>
  );
}