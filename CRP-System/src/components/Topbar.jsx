import { Link, NavLink } from "react-router-dom";

export default function Topbar() {
  return (
    <header className="topbar">
      <div className="container">
        <Link to="/dashboard" className="brand">
          <span className="brand-mark">CRP</span>
          <span className="brand-text">
            <strong>Company Registration Portal</strong>
          </span>
        </Link>
        <nav className="nav right">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => (isActive ? "active" : undefined)}
          >
            Dashboard
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
