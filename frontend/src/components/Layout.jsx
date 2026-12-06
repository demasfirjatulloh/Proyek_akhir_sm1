import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { getInitials } from "../utils/format";
import { Icon } from "./ui";

const navItems = {
  STUDENT: [
    { to: "/student", label: "Buat Pesanan", icon: "store", end: true },
    { to: "/student/orders", label: "Riwayat Pesanan", icon: "receipt" },
  ],
  MERCHANT: [{ to: "/merchant", label: "Kelola Order", icon: "receipt" }],
  ADMIN: [{ to: "/admin", label: "Dashboard Admin", icon: "grid" }],
};

const roleLabels = {
  STUDENT: "Siswa",
  MERCHANT: "Merchant",
  ADMIN: "Administrator",
};

const pageTitles = {
  "/student": "Buat Pesanan",
  "/student/orders": "Riwayat Pesanan",
  "/merchant": "Kelola Order",
  "/admin": "Dashboard Admin",
};

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Move focus into the mobile drawer and trap it there while open, then
  // restore focus to the trigger. The trap only applies at the drawer
  // breakpoint; if the viewport becomes desktop while the drawer is open,
  // close it and remove the listener/focus trap before the desktop layout
  // takes over.
  useEffect(() => {
    if (!mobileOpen) return undefined;

    if (window.innerWidth > 900) {
      setMobileOpen(false);
      return undefined;
    }

    const sidebar = sidebarRef.current;
    const previouslyFocused = document.activeElement;
    let restoreFocus = true;

    const getFocusable = () => {
      if (!sidebar) return [];
      return Array.from(sidebar.querySelectorAll("a[href], button:not([disabled])"));
    };

    const closeForViewport = () => {
      if (window.innerWidth > 900) {
        restoreFocus = false;
        setMobileOpen(false);
      }
    };

    getFocusable()[0]?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (!sidebar.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", closeForViewport);

    return () => {
      window.removeEventListener("resize", closeForViewport);
      document.removeEventListener("keydown", onKeyDown);
      if (restoreFocus && previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [mobileOpen]);

  if (!user) return null;

  const items = navItems[user.role] || [];
  const roleLabel = roleLabels[user.role] || user.role;
  const pageTitle = pageTitles[location.pathname] || "Smart Canteen";

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${mobileOpen ? "is-open" : ""}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        ref={sidebarRef}
        className={`sidebar ${mobileOpen ? "is-open" : ""}`}
        aria-label="Navigasi utama"
      >
        <div className="sidebar-top">
          <div className="brand">
            <span className="brand-mark">🍜</span>
            <div className="brand-text">
              <strong>Smart Canteen</strong>
              <span>Kampus digital</span>
            </div>
          </div>
          <button
            type="button"
            className="icon-button sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Navigasi utama">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="avatar">{getInitials(user.email)}</span>
            <div>
              <strong>{user.email || "Pengguna"}</strong>
              <span>{roleLabel}</span>
            </div>
          </div>
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <Icon name="logout" size={17} />
            Keluar
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu"
              aria-expanded={mobileOpen}
              aria-controls="app-sidebar"
            >
              <Icon name="menu" size={20} />
            </button>
            <div>
              <div className="topbar-title">{pageTitle}</div>
              <div className="topbar-subtitle">{roleLabel}</div>
            </div>
          </div>

          <div className="topbar-user">
            <div className="user-meta">
              <strong>{user.email || "Pengguna"}</strong>
              <span>{roleLabel}</span>
            </div>
            <span className="avatar">{getInitials(user.email)}</span>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}