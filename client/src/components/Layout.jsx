import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BookOpen,
  Cloud,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Award,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, cloudStatus, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/courses', label: 'Courses', icon: BookOpen },
    {
      to: '/grades',
      label: user?.role === 'instructor' ? 'Gradebook' : 'Grades & Progress',
      icon: Award,
    },
  ];

  const dbLabel =
    cloudStatus?.dbProvider === 'mongodb'
      ? 'MongoDB Atlas'
      : cloudStatus?.dbProvider === 'firebase'
      ? 'Firestore'
      : 'Local DB';

  const storageLabel =
    cloudStatus?.storageProvider === 's3'
      ? 'AWS S3'
      : cloudStatus?.storageProvider === 'firebase'
      ? 'Firebase Storage'
      : 'Local Storage';

  return (
    <div className="app-shell">
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}

      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={22} />
          </div>
          <div>
            <div className="brand-title">UniCloud LMS</div>
            <div className="brand-sub">Cloud University Portal</div>
          </div>
        </div>

        <nav className="nav-links">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="cloud-pill" title="Active Cloud Adapters">
            <Cloud size={15} />
            <span>
              {dbLabel} · {storageLabel}
            </span>
          </div>

          <div className="user-pill">
            <div className="user-pill-name">{user?.name}</div>
            <div className="user-pill-role">
              {user?.role} {user?.department ? `· ${user.department}` : ''}
            </div>
          </div>

          <button className="btn btn-ghost btn-sm" onClick={logout}>
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="mobile-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GraduationCap size={20} />
            <strong>UniCloud LMS</strong>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
