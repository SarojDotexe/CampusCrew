import React, { useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Compass,
  FilePlus2,
  Flag,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  ScrollText,
  Send,
  Settings,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import { Avatar, Badge } from '../common';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { APP_NAME, USER_ROLES } from '../../utils/constants';
import { cn } from '../../utils/cn';

const CLIENT_NAV_ITEMS = [
  { label: 'Overview', to: '/client/dashboard', icon: LayoutDashboard, end: true },
  { label: 'My Tasks', to: '/client/tasks', icon: FolderKanban, end: true },
  { label: 'Post a Task', to: '/client/tasks/create', icon: FilePlus2 },
  { label: 'Proposals', to: '/client/proposals', icon: Send },
  { label: 'Messages', to: '/client/messages', icon: MessageSquare },
  { label: 'Profile', to: '/client/profile', icon: User },
  { label: 'Settings', to: '/client/settings', icon: Settings },
];

const FREELANCER_NAV_ITEMS = [
  { label: 'Overview', to: '/freelancer/dashboard', icon: LayoutDashboard, end: true },
  { label: 'Explore Tasks', to: '/freelancer/explore', icon: Compass },
  { label: 'My Proposals', to: '/freelancer/proposals', icon: Send },
  { label: 'Active Projects', to: '/freelancer/projects', icon: Briefcase },
  { label: 'Completed Projects', to: '/freelancer/completed', icon: CheckCircle2 },
  { label: 'Messages', to: '/freelancer/messages', icon: MessageSquare },
  { label: 'My Profile', to: '/freelancer/profile', icon: User },
  { label: 'Settings', to: '/freelancer/settings', icon: Settings },
];

const ADMIN_NAV_ITEMS = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard, end: true },
  { label: 'Users', to: '/admin/users', icon: Users },
  { label: 'Tasks', to: '/admin/tasks', icon: FolderKanban },
  { label: 'Orders', to: '/admin/orders', icon: Briefcase },
  { label: 'Reviews', to: '/admin/reviews', icon: Star },
  { label: 'Reports', to: '/admin/reports', icon: Flag },
  { label: 'Announcements', to: '/admin/announcements', icon: Megaphone },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: ScrollText },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

function SidebarContent({
  items,
  user,
  unreadMessagesCount,
  acceptedProposalsCount,
  pendingReviewsCount,
  onNavigate,
  onLogout,
  showClose,
  onClose,
}) {
  return (
    <div className="flex h-full flex-col bg-white dark:bg-night-surface">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-navy-200/80 px-4 dark:border-night-border">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white dark:bg-brand-600">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-navy-900 leading-tight dark:text-night-text">
              {APP_NAME}
            </p>
            <p className="text-[11px] font-medium capitalize text-brand-600 dark:text-brand-400">
              {user?.role} Portal
            </p>
          </div>
        </Link>

        {showClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard menu"
            className="touch-target inline-flex items-center justify-center rounded-lg text-navy-600 hover:bg-navy-100 dark:text-night-muted dark:hover:bg-night-hover dark:hover:text-night-text lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Dashboard navigation">
        {items.map((item) => {
          const Icon = item.icon;
          const isMessages = item.label === 'Messages';
          const isFreelancerProposals = item.label === 'My Proposals';
          const isPendingReviewNav =
            (user?.role === USER_ROLES.FREELANCER && item.label === 'Completed Projects') ||
            (user?.role === USER_ROLES.CLIENT && item.label === 'My Tasks');
          const badgeCount = isMessages
            ? unreadMessagesCount
            : isFreelancerProposals
              ? acceptedProposalsCount
              : isPendingReviewNav
                ? pendingReviewsCount
                : 0;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-50 text-brand-700 font-semibold dark:bg-brand-500/15 dark:text-brand-300'
                    : 'text-navy-600 hover:bg-navy-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-night-card dark:hover:text-night-text'
                )
              }
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="relative inline-flex shrink-0">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {badgeCount > 0 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute -right-1 -top-1 h-2 w-2 rounded-full ring-2 ring-white dark:ring-night-surface',
                        isFreelancerProposals
                          ? 'bg-emerald-500'
                          : isPendingReviewNav
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      )}
                    />
                  )}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {badgeCount > 0 && (
                <span
                  className={cn(
                    'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none text-white',
                    isFreelancerProposals
                      ? 'bg-emerald-600'
                      : isPendingReviewNav
                        ? 'bg-amber-600'
                        : 'bg-rose-600'
                  )}
                >
                  {badgeCount > 99 ? '99+' : badgeCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User & Logout Footer */}
      <div className="border-t border-navy-200/80 p-3.5 space-y-3 dark:border-night-border">
        <div className="flex items-center gap-2.5 rounded-xl bg-navy-50 p-2.5 dark:bg-night-card">
          <Avatar src={user?.avatar} name={user?.fullName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-navy-900 dark:text-night-text">
              {user?.fullName}
            </p>
            <Badge variant="primary" size="sm" className="mt-0.5 capitalize">
              {user?.role}
            </Badge>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 active:bg-rose-100 dark:text-rose-400 dark:hover:bg-rose-500/15 dark:active:bg-rose-500/20 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Responsive DashboardSidebar: static left sidebar on lg+ screens, slide-out drawer on mobile/tablet.
 */
export default function DashboardSidebar({ isMobileOpen, onCloseMobile }) {
  const { user, logout } = useAuth();
  const { unreadMessagesCount, acceptedProposalsCount, pendingReviewsCount } = useRealtime();
  const navigate = useNavigate();

  const items =
    user?.role === USER_ROLES.ADMIN
      ? ADMIN_NAV_ITEMS
      : user?.role === USER_ROLES.FREELANCER
        ? FREELANCER_NAV_ITEMS
        : CLIENT_NAV_ITEMS;

  useEffect(() => {
    if (!isMobileOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileOpen, onCloseMobile]);

  const handleLogout = () => {
    logout();
    onCloseMobile?.();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {/* Desktop Static Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-navy-200/80 lg:bg-white dark:lg:border-night-border dark:lg:bg-night-surface">
        <div className="sticky top-0 h-screen">
          <SidebarContent
            items={items}
            user={user}
            unreadMessagesCount={unreadMessagesCount}
            acceptedProposalsCount={acceptedProposalsCount}
            pendingReviewsCount={pendingReviewsCount}
            onLogout={handleLogout}
          />
        </div>
      </aside>

      {/* Mobile/Tablet Slide-Out Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation drawer"
        >
          <div
            className="fixed inset-0 bg-navy-950/50 backdrop-blur-[1px] dark:bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative flex h-full w-[82vw] max-w-xs flex-col shadow-drawer dark:border-r dark:border-night-border">
            <SidebarContent
              items={items}
              user={user}
              unreadMessagesCount={unreadMessagesCount}
              acceptedProposalsCount={acceptedProposalsCount}
              pendingReviewsCount={pendingReviewsCount}
              onNavigate={onCloseMobile}
              onLogout={handleLogout}
              showClose
              onClose={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
