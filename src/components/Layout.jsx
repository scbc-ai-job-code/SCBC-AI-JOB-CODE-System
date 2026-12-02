import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="topbar justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-sm"
            style={{
              background: 'linear-gradient(135deg, #EAB308, #CA8A04)',
              color: '#0B0F19',
            }}
          >
            LPR
          </div>
          <div>
            <div className="font-bold text-sm tracking-wide text-slate-50">
              Loan Purpose Report System
            </div>
            <div className="text-xs text-slate-400">
              Credit Compliance &amp; Fund Utilization Portal
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn-gold text-xs py-2 px-3"
            onClick={() => navigate('/client/new')}
          >
            + New LPR
          </button>
          <button
            type="button"
            className="btn text-xs py-2 px-3"
            onClick={handleLogout}
          >
            Sign Out
          </button>
        </div>
      </header>

      <div className="portal flex-1">
        <aside className="sidebar">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 px-3 mb-2 font-semibold">
            Navigation
          </div>
          <nav className="flex flex-col gap-1">
            <NavLink to="/dashboard">Dashboard Overview</NavLink>
            <NavLink to="/client/new">New Client LPR</NavLink>
          </nav>
        </aside>

        <main className="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}