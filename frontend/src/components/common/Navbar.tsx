import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  LayoutDashboard,
  FileText,
  Calendar,
  BarChart3,
  Mail,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { trackerService } from '../../services/trackerService';
import { NotificationPopover } from './NotificationPopover';

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
};

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [appCount, setAppCount] = useState<number | null>(null);
  const [gmailPendingCount, setGmailPendingCount] = useState<number | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    const fetchAppCount = () => {
      trackerService
        .getApplications()
        .then((apps) => {
          if (mounted) setAppCount(apps.length);
        })
        .catch(() => {
          /* non-blocking badge count */
        });
    };
    const fetchGmailCount = () => {
      trackerService
        .getGmailStatus()
        .then((status) => {
          if (mounted) setGmailPendingCount(status.pendingCount ?? 0);
        })
        .catch(() => {
          /* non-blocking badge count */
        });
    };
    fetchAppCount();
    fetchGmailCount();
    window.addEventListener('applications:updated', fetchAppCount);
    window.addEventListener('gmail:updated', fetchGmailCount);
    return () => {
      mounted = false;
      window.removeEventListener('applications:updated', fetchAppCount);
      window.removeEventListener('gmail:updated', fetchGmailCount);
    };
  }, [location.pathname]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinks = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Applications', path: '/applications', icon: FileText, count: appCount },
    { name: 'Reminders', path: '/reminders', icon: Calendar },
    { name: 'Analytics', path: '/analytics', icon: BarChart3 },
    {
      name: 'Gmail Sync',
      path: '/gmail',
      icon: Mail,
      count: gmailPendingCount && gmailPendingCount > 0 ? gmailPendingCount : null,
    },
  ];

  const isLinkActive = (path: string) =>
    path === '/dashboard'
      ? location.pathname === '/' || location.pathname === '/dashboard'
      : location.pathname.startsWith(path);

  const renderNavLinks = () => (
    <nav className="flex-1 px-3 py-2 space-y-1">
      {navLinks.map((link) => {
        const Icon = link.icon;
        const active = isLinkActive(link.path);
        return (
          <Link
            key={link.name}
            to={link.path}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium active:scale-[0.98] transition-all duration-150 ${
              active
                ? 'bg-surface shadow-card text-brand-600'
                : 'text-muted hover:bg-surface-container-low hover:text-ink'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate">{link.name}</span>
            </div>
            {typeof link.count === 'number' && (
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${
                  active
                    ? 'bg-brand-50 text-brand-600'
                    : 'bg-surface-container text-ink'
                }`}
              >
                {link.count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const renderProfileCard = () =>
    user ? (
      <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface border border-line shadow-card">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-semibold shrink-0">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-ink truncate">{user.name}</div>
            <div className="text-[11px] text-muted truncate">{user.email}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="p-1.5 rounded-lg text-muted hover:bg-surface-container-low hover:text-status-rejected transition-colors shrink-0"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    ) : null;

  return (
    <>
      {/* Mobile Top Header */}
      <header className="md:hidden bg-surface sticky top-0 z-40 px-4 h-16 flex items-center justify-between border-b border-line shadow-card">
        <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-brand-600 flex items-center justify-center text-white shrink-0 shadow-card">
            <Briefcase className="w-4 h-4" />
          </div>
          <span className="text-base font-bold text-ink tracking-tight truncate">
            Smart Career Tracker
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <NotificationPopover variant="icon" />
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            className="p-2 rounded-xl text-muted hover:bg-surface-container-low hover:text-ink transition-colors"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-zinc-950/40"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white border-r border-line flex flex-col h-full z-10 shadow-overlay">
            <div className="px-5 pt-5 pb-4 flex items-center justify-between border-b border-line">
              <Link to="/dashboard" className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center text-white shrink-0 shadow-card">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-ink leading-tight truncate">
                    Smart Career Tracker
                  </div>
                  <div className="text-xs text-muted truncate">Application Manager</div>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-muted hover:bg-surface-container-low hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderNavLinks()}

            <div className="p-3 border-t border-line space-y-2">{renderProfileCard()}</div>
          </aside>
        </div>
      )}

      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-background border-r border-line z-40">
        {/* Brand Header */}
        <Link to="/dashboard" className="px-5 pt-6 pb-5 flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-brand-600 group-hover:bg-brand-700 flex items-center justify-center text-white shrink-0 shadow-card transition-colors">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink leading-tight truncate">
              Smart Career Tracker
            </div>
            <div className="text-xs text-muted truncate">Application Manager</div>
          </div>
        </Link>

        {/* Primary Links */}
        {renderNavLinks()}

        {/* Bottom Utility Section */}
        <div className="p-3 border-t border-line space-y-2">
          <NotificationPopover variant="sidebar" />
          {renderProfileCard()}
        </div>
      </aside>
    </>
  );
};
