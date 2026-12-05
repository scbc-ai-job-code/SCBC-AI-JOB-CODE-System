
import { Link, Outlet, useLocation } from 'react-router-dom';
import { crgNavItem, crgSubNavItems } from '../modules/crg/index.jsx';
import useCRGUser from '../modules/crg/hooks/useCRGUser.js';

export default function DevMainLayout() {
  const user = useCRGUser();
  const location = useLocation();
  const showCrgNav = user && crgNavItem.roles.includes(user.role);

  return (
    <div className="min-vh-100 d-flex flex-column">
      <nav className="navbar navbar-expand-lg crg-topbar px-3 py-2">
        <Link className="navbar-brand fw-semibold d-flex align-items-center gap-2" to={crgNavItem.path}>
          <span className="badge bg-warning text-dark">SCBC</span>
          <span>Unified 35-Module Portal</span>
          <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle">CRG Module</span>
        </Link>

        <div className="ms-auto small">
          {user && (
            <span className="text-light">
              {user.name} <span className="badge bg-secondary text-uppercase ms-1">Staff</span>
            </span>
          )}
        </div>
      </nav>

      <div className="container-fluid flex-grow-1">
        <div className="row min-vh-100">
          <aside className="col-md-3 col-lg-2 crg-sidebar py-3">
            <div className="text-uppercase text-muted small fw-semibold px-2 mb-2">CRG Workspace</div>
            <ul className="nav nav-pills flex-column gap-1">
              {showCrgNav && crgSubNavItems.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <li className="nav-item" key={item.path}>
                    <Link to={item.path} className={`nav-link${active ? ' active' : ''}`}>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
              {user?.role === 'staff' && (
                <li className="nav-item mt-2 pt-2 border-top">
                  <Link
                    to={`${crgNavItem.path}/new`}
                    className={`nav-link${location.pathname === `${crgNavItem.path}/new` ? ' active' : ''}`}
                  >
                    + New Application
                  </Link>
                </li>
              )}
            </ul>
          </aside>
          <main className="col-md-9 col-lg-10 py-3">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
