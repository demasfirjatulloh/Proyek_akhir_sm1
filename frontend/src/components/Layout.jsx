import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { getInitials } from "../utils/format";
import { Icon } from "./ui";

const navItems = {
  STUDENT: [
    { to: "/student", label: "Buat Pesanan", icon: "store" },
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

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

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

      <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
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