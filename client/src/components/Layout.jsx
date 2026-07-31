import { Bell, LogOut, Menu, Orbit, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { Link, NavLink, useNavigate } from "../lib/router.jsx";

export function Layout({ children, dark = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <div className={dark ? "site dark" : "site"}>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="EventSphere home">
          <span className="brand-mark"><Orbit size={21} /></span>
          <span>EventSphere</span>
        </Link>
        <button className="icon-button mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle navigation">
          {open ? <X /> : <Menu />}
        </button>
        <nav className={open ? "nav-links open" : "nav-links"}>
          <NavLink to="/#expos" onClick={() => setOpen(false)}>Expos</NavLink>
          <NavLink to="/#features" onClick={() => setOpen(false)}>Platform</NavLink>
          {user ? (
            <>
              <NavLink to="/dashboard" onClick={() => setOpen(false)}>Dashboard</NavLink>
              <Link to="/dashboard" className="notification-link" aria-label="Notifications" onClick={() => setOpen(false)}><Bell size={18} /></Link>
              <button className="text-button" onClick={() => { logout(); navigate("/login"); }}><LogOut size={16} /> Log out</button>
            </>
          ) : (
            <>
              <a href="/login">Sign in</a>
              <a href="/register" className="button button-small">Create account</a>
            </>
          )}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div><span className="brand footer-brand"><Orbit size={18} /> EventSphere</span><p>Complex events. One calm command center.</p></div>
        <div className="footer-links"><a href="#expos">Discover</a><a href="#features">Capabilities</a><a href="/login">Account</a></div>
        <p className="footer-note">© 2026 EventSphere Management</p>
      </footer>
    </div>
  );
}
