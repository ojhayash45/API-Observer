import { Activity, ArrowLeft, Braces, Clock3, Gauge, LogOut, Route as RouteIcon, Settings } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const links = [
  ["/dashboard", "Dashboard", Activity],
  ["/builder", "API Builder", Braces],
  ["/history", "Request History", Clock3],
  ["/metrics", "Metrics", Gauge],
  ["/tracing", "Distributed Tracing", RouteIcon],
  ["/settings", "Settings", Settings],
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState("");

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(error.response?.data?.error || "Unable to log out. Please try again.");
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="API Observer home">
          <img className="brand-mark" src="/api-observer.svg" alt="" />
          <div><strong>API Observer</strong><small>Test · Trace · Understand</small></div>
        </Link>
        <nav>
          <NavLink to="/" className="nav-link"><ArrowLeft size={18} /> <span>Home</span></NavLink>
          {links.map(([path, label, Icon]) => (
            <NavLink key={path} to={path} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
              <Icon size={18} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-account">
          <span className="account-avatar">{user?.name?.slice(0, 1).toUpperCase() || "A"}</span>
          <span className="account-details"><strong>{user?.name}</strong><small>{user?.email}</small></span>
          <button type="button" className="logout-button" onClick={handleLogout} aria-label="Log out" title="Log out"><LogOut size={17} /></button>
        </div>
      </aside>
      <main className="main-content">
        <header className="workspace-topbar">
          <Link to="/">API Observer</Link>
          <span>Signed in as <strong>{user?.name}</strong></span>
        </header>
        {logoutError && <div className="error-state logout-error" role="alert">{logoutError}</div>}
        {children}
      </main>
    </div>
  );
}