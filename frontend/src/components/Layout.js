import { NavLink } from "react-router-dom";
import { Activity, Braces, Clock3, Gauge, Route as RouteIcon, Settings } from "lucide-react";

const links = [
  ["/dashboard", "Dashboard", Activity],
  ["/builder", "API Builder", Braces],
  ["/history", "Request History", Clock3],
  ["/metrics", "Metrics", Gauge],
  ["/tracing", "Distributed Tracing", RouteIcon],
  ["/settings", "Settings", Settings],
];

export default function Layout({ children }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">AO</span><div><strong>API Observability</strong><small>Distributed tracing</small></div></div>
        <nav>
          {links.map(([path, label, Icon]) => (
            <NavLink key={path} to={path} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
              <Icon size={18} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}