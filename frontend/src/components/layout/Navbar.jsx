import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, LayoutDashboard, LogOut, Menu } from 'lucide-react';
import { Avatar, Button, ThemeToggle } from '../common';
import { useAuth } from '../../hooks/useAuth';
import { APP_NAME, USER_ROLES } from '../../utils/constants';
import { cn } from '../../utils/cn';
import MobileNavigation from './MobileNavigation';

const PUBLIC_NAV_ITEMS = [
  { label: 'Explore Tasks', to: '/explore' },
  { label: 'Find Freelancers', to: '/#featured-freelancers' },
  { label: 'How It Works', to: '/#how-it-works' },
];

/**
 * Sticky responsive public Navbar.
 * Shows full links & CTAs on md+ screens and a thumb-friendly hamburger drawer on mobile.
 */
export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  const dashboardPath =
    user?.role === USER_ROLES.FREELANCER ? '/freelancer/dashboard' : '/client/dashboard';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleNavClick = (to) => {
    if (to.includes('#') && location.pathname === '/') {
      const targetId = to.split('#')[1];
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-navy-200/80 bg-white/95 backdrop-blur-sm dark:border-night-border dark:bg-night-surface/95">
        <div className="container-app flex h-16 items-center justify-between gap-3">
          {/* Brand Logo */}
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white shadow-sm dark:bg-brand-600">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-navy-900 whitespace-nowrap dark:text-night-text">
              {APP_NAME}
            </span>
          </Link>

          {/* Desktop Navigation (shown on lg+ so 768px tablets never wrap or truncate) */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {PUBLIC_NAV_ITEMS.map((item) => {
              const isHash = item.to.includes('#');
              const isActive = isHash
                ? location.pathname === '/' && location.hash === `#${item.to.split('#')[1]}`
                : location.pathname === item.to;

              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => handleNavClick(item.to)}
                  className={cn(
                    'inline-flex min-h-[40px] items-center whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                      : 'text-navy-600 hover:bg-navy-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-night-card dark:hover:text-night-text'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Auth CTAs + Theme Toggle */}
          <div className="hidden lg:flex shrink-0 items-center gap-2.5">
            <ThemeToggle />
            {isAuthenticated && user ? (
              <>
                <Link to={dashboardPath}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="whitespace-nowrap"
                    leftIcon={<LayoutDashboard className="h-4 w-4" />}
                  >
                    Dashboard
                  </Button>
                </Link>
                <div className="flex items-center gap-2 pl-1">
                  <Avatar src={user.avatar} name={user.fullName} size="sm" />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleLogout}
                    leftIcon={<LogOut className="h-4 w-4" />}
                  >
                    Logout
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="whitespace-nowrap">
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm" className="whitespace-nowrap">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile & Tablet Controls */}
          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="touch-target inline-flex items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-700 hover:bg-navy-50 active:bg-navy-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-night-border dark:bg-night-card dark:text-slate-200 dark:hover:bg-night-hover"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <MobileNavigation
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        navItems={PUBLIC_NAV_ITEMS}
      />
    </>
  );
}
