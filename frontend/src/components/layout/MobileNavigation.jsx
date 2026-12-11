import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  X,
  Compass,
  Users,
  HelpCircle,
  ArrowRight,
  LayoutDashboard,
  LogOut,
} from 'lucide-react';
import { Avatar, Button } from '../common';
import { useAuth } from '../../hooks/useAuth';
import { APP_NAME, APP_TAGLINE, USER_ROLES } from '../../utils/constants';
import { cn } from '../../utils/cn';

/**
 * Mobile slide-out navigation drawer with 44px+ touch targets and active state indicators.
 */
export default function MobileNavigation({ isOpen, onClose, navItems = [] }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  const dashboardPath =
    user?.role === USER_ROLES.FREELANCER ? '/freelancer/dashboard' : '/client/dashboard';

  const handleLogout = () => {
    logout();
    onClose();
    navigate('/login');
  };

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getIcon = (label) => {
    if (label.includes('Explore')) return <Compass className="h-4 w-4 shrink-0" />;
    if (label.includes('Freelancer')) return <Users className="h-4 w-4 shrink-0" />;
    return <HelpCircle className="h-4 w-4 shrink-0" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-navy-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out drawer */}
      <nav className="relative ml-auto flex h-full w-[85vw] max-w-xs flex-col bg-white shadow-drawer">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3.5">
          <Link to="/" onClick={onClose} className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-navy-900 leading-tight">
                {APP_NAME}
              </p>
              <p className="truncate text-[11px] text-navy-500">{APP_TAGLINE}</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="touch-target inline-flex items-center justify-center rounded-lg text-navy-600 hover:bg-navy-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-navy-400">
            Marketplace
          </p>
          {navItems.map((item) => {
            const isHash = item.to.includes('#');
            const isActive = isHash
              ? location.pathname === '/' && location.hash === `#${item.to.split('#')[1]}`
              : location.pathname === item.to;

            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => {
                  onClose();
                  if (isHash) {
                    const targetId = item.to.split('#')[1];
                    setTimeout(() => {
                      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
                    }, 50);
                  }
                }}
                className={cn(
                  'flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-50 text-brand-700 font-semibold'
                    : 'text-navy-700 hover:bg-navy-100 hover:text-navy-900 active:bg-navy-200'
                )}
              >
                <span className="flex items-center gap-3">
                  {getIcon(item.label)}
                  <span>{item.label}</span>
                </span>
                <ArrowRight className="h-4 w-4 opacity-40" />
              </Link>
            );
          })}
        </div>

        {/* Bottom Auth Actions */}
        <div className="border-t border-navy-100 bg-navy-50/70 p-4 space-y-2.5">
          {isAuthenticated && user ? (
            <>
              <div className="flex items-center gap-2.5 pb-1">
                <Avatar src={user.avatar} name={user.fullName} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy-900">{user.fullName}</p>
                  <p className="truncate text-xs text-navy-500 capitalize">{user.role}</p>
                </div>
              </div>
              <Link to={dashboardPath} onClick={onClose} className="block">
                <Button
                  variant="primary"
                  fullWidth
                  leftIcon={<LayoutDashboard className="h-4 w-4" />}
                >
                  Dashboard
                </Button>
              </Link>
              <Button
                variant="outline"
                fullWidth
                onClick={handleLogout}
                leftIcon={<LogOut className="h-4 w-4" />}
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={onClose} className="block">
                <Button variant="outline" fullWidth>
                  Login
                </Button>
              </Link>
              <Link to="/register" onClick={onClose} className="block">
                <Button variant="primary" fullWidth>
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
