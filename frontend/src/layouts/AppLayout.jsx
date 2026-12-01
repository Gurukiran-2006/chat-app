import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Icon } from "../components/ui";

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark"><Icon name="shield" size={18} /></span>
      <span>Guarded Chat</span>
    </div>
  );
}

const NavItem = ({ to, icon, children }) => (
  <NavLink to={to} className={({ isActive }) => "nav-item" + (isActive ? " active" : "")}>
    <Icon name={icon} />
    <span>{children}</span>
  </NavLink>
);

export default function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="app">
      <div className={"scrim" + (open ? " on" : "")} onClick={() => setOpen(false)} />
      <aside className={"rail" + (open ? " open" : "")}>
        <Brand />
        <nav className="nav" aria-label="Main">
          <NavItem to="/chat" icon="chat">Chat</NavItem>
          {isAdmin && (
            <>
              <div className="nav-group">Security</div>
              <NavItem to="/security/input" icon="shield">Input Guard</NavItem>
              <NavItem to="/security/output" icon="output">Output Scanner</NavItem>
              <NavItem to="/security/redteam" icon="flask">Red Team</NavItem>
            </>
          )}
        </nav>

        <div className="rail-foot">
          <div className="me">
            <span className="avatar">{(user?.name || "?").slice(0, 1).toUpperCase()}</span>
            <div className="me-text">
              <strong>{user?.name}</strong>
              <span className="muted">{isAdmin ? "Admin" : user?.email}</span>
            </div>
          </div>
          <div className="rail-actions">
            <button className="icon-btn" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
              <Icon name={theme === "dark" ? "sun" : "moon"} />
            </button>
            <button className="icon-btn" onClick={logout} aria-label="Sign out">
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <div className="topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open navigation">
            <Icon name="menu" />
          </button>
          <Brand />
        </div>
        <Outlet />
      </div>
    </div>
  );
}
