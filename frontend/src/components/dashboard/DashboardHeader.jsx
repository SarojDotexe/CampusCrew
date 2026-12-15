import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, Menu, MessageSquare, Star } from 'lucide-react';
import { Avatar, ThemeToggle } from '../common';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { USER_ROLES } from '../../utils/constants';

/**
 * Sticky top bar inside Client and Freelancer dashboards with mobile drawer toggle
 * and real-time inbox/proposal notification indicators.
 */
export default function DashboardHeader({ title, subtitle, action, onOpenSidebar }) {
  const { user } = useAuth();
  const {
    unreadMessagesCount,
    acceptedProposalsCount,
    pendingReviewsCount,
    pendingReviews,
  } = useRealtime();

  const isAdmin = user?.role === USER_ROLES.ADMIN;
  const isFreelancer = user?.role === USER_ROLES.FREELANCER;
  const messagesPath = isFreelancer ? '/freelancer/messages' : '/client/messages';
  const primaryReviewOrderId = pendingReviews?.[0]?.orderId;
  const pendingReviewPath = isFreelancer
    ? primaryReviewOrderId
      ? `/freelancer/projects?tab=completed&reviewOrderId=${primaryReviewOrderId}`
      : '/freelancer/completed'
    : primaryReviewOrderId
      ? `/client/tasks?reviewOrderId=${primaryReviewOrderId}`
      : '/client/tasks';

  return (
    <header className="sticky top-0 z-30 border-b border-navy-200/80 bg-white/95 backdrop-blur-sm dark:border-night-border dark:bg-night-surface/95">
      <div className="flex min-h-[64px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open dashboard menu"
            className="touch-target inline-flex shrink-0 items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-700 hover:bg-navy-50 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-night-border dark:bg-night-card dark:text-slate-200 dark:hover:bg-night-hover"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-navy-900 dark:text-night-text sm:text-xl">
              {title}
            </h1>
            {subtitle && (
              <p className="hidden truncate text-xs text-navy-500 dark:text-night-muted sm:block">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {action}

          <ThemeToggle />

          {!isAdmin && pendingReviewsCount > 0 && (
            <Link
              to={pendingReviewPath}
              aria-label={`${pendingReviewsCount} completed project pending your review`}
              title={`${pendingReviewsCount} completed project(s) awaiting your review`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 transition-colors"
            >
              <Star className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white">
                {pendingReviewsCount > 9 ? '9+' : pendingReviewsCount}
              </span>
            </Link>
          )}

          {!isAdmin && isFreelancer && acceptedProposalsCount > 0 && (
            <Link
              to="/freelancer/proposals"
              aria-label={`${acceptedProposalsCount} accepted proposal notification`}
              title="Proposal accepted!"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25 transition-colors"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                {acceptedProposalsCount > 9 ? '9+' : acceptedProposalsCount}
              </span>
            </Link>
          )}

          {!isAdmin && (
            <Link
              to={messagesPath}
              aria-label={
                unreadMessagesCount > 0
                  ? `Inbox (${unreadMessagesCount} unread messages)`
                  : 'Inbox'
              }
              title={
                unreadMessagesCount > 0
                  ? `${unreadMessagesCount} unread message(s)`
                  : 'Messages'
              }
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-700 hover:bg-navy-50 dark:border-night-border dark:bg-night-card dark:text-slate-200 dark:hover:bg-night-hover transition-colors"
            >
              <MessageSquare className="h-4 w-4" />
              {unreadMessagesCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                </span>
              )}
            </Link>
          )}

          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-navy-200 dark:border-night-border">
            <Avatar src={user?.avatar} name={user?.fullName} size="sm" />
            <div className="hidden md:block text-left">
              <p className="text-xs font-semibold text-navy-900 dark:text-night-text leading-tight">
                {user?.fullName}
              </p>
              <p className="text-[11px] text-navy-500 dark:text-night-muted capitalize">
                {user?.role}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
