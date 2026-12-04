import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Bell, Building2, ClipboardList, FilePlus2, FileText, FolderOpen, History, LayoutDashboard, Search, Settings, ShieldCheck, Timer, UserPlus, Users, UserCircle2, CheckCheck, BarChart3 } from 'lucide-react';
import { useApp } from '../context/AppContext';

const NAV = [
  ['Overview', [['/', 'Dashboard', LayoutDashboard, true]]],
  ['Customers', [['/customers', 'All customers', Building2, true], ['/customers/new', 'Register customer', UserPlus]]],
  ['VAT filing', [['/filings/new', 'New VAT filing', FilePlus2], ['/filings', 'All filings', ClipboardList, true], ['/filings/pending', 'Pending filings', Timer], ['/filings/completed', 'Completed filings', CheckCheck], ['/filings/history', 'Filing history', History]]],
  ['Records', [['/documents', 'Documents', FolderOpen], ['/reports', 'Reports & analytics', BarChart3], ['/notifications', 'Notifications', Bell]]],
  ['Administration', [['/staff', 'Staff', Users], ['/audit', 'Audit logs', ShieldCheck], ['/settings', 'Settings & tax rules', Settings]]],
];

export default function AppLayout() {
  const { staff, actor, actorId, setActorId, unread, backendError } = useApp();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  return (
    <div className="shell">
      <aside className="side noprint">
        <div className="brand"><b>VTF<i>·</i>DESK</b><small>VAT FILING · STAFF CONSOLE</small></div>
        {NAV.map(([group, items]) => (
          <div className="navgrp" key={group}>
            <div className="navlbl">{group}</div>
            {items.map(([to, label, Icon, end]) => (
              <NavLink key={to} to={to} end={!!end} className={({ isActive }) => `navl ${isActive ? 'active' : ''}`}>
                <Icon size={15} />{label}{to === '/notifications' && unread > 0 && <span className="badge rounded-pill">{unread}</span>}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="actor">
          <label>Working as</label>
          <select className="form-select form-select-sm mt-1" value={actorId} onChange={(e) => setActorId(e.target.value)}>
            {!staff.length && <option value="">— add staff first —</option>}
            {staff.filter((s) => s.active !== false).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <NavLink to="/profile" className="d-flex align-items-center gap-2 mt-2 text-secondary" style={{ fontSize: 12 }}><UserCircle2 size={14} />My profile</NavLink>
        </div>
      </aside>
      <div className="main">
        <header className="top noprint">
          <form className="search" onSubmit={(e) => { e.preventDefault(); nav(`/customers?search=${encodeURIComponent(q)}`); }}>
            <Search size={15} /><input className="form-control form-control-sm" placeholder="Search customer name, TIN, VAT no, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <div className="ms-auto d-flex align-items-center gap-3">
            <small className="text-secondary d-none d-md-inline"><FileText size={13} className="me-1" />Internal preparation system · not connected to IRD e-services</small>
            <NavLink to="/notifications" className="text-secondary position-relative"><Bell size={18} />{unread > 0 && <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill" style={{ background: 'var(--gold)', color: '#111' }}>{unread}</span>}</NavLink>
          </div>
        </header>
        {backendError && <div className="alert alert-danger m-3 mb-0">Backend not reachable: {backendError}</div>}
        {!backendError && !staff.length && <div className="alert alert-warning m-3 mb-0">No staff members yet. <NavLink to="/staff">Add the first staff member</NavLink> so edits can be attributed.</div>}
        <Outlet />
      </div>
    </div>
  );
}
