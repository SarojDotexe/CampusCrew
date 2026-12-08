import React from 'react';
import { Menu } from 'lucide-react';
import { Avatar } from '../common';
import { useAuth } from '../../hooks/useAuth';

/**
 * Sticky top bar inside Client and Freelancer dashboards with mobile drawer toggle.
 */
export default function DashboardHeader({ title, subtitle, action, onOpenSidebar }) {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-navy-200/80 bg-white/95 backdrop-blur-sm">
      <div className="flex min-h-[64px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open dashboard menu"
            className="touch-target inline-flex shrink-0 items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-700 hover:bg-navy-50 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-navy-900 sm:text-xl">{title}</h1>
            {subtitle && (
              <p className="hidden truncate text-xs text-navy-500 sm:block">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {action}
          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-navy-200">
            <Avatar name={user?.fullName} size="sm" />
            <div className="hidden md:block text-left">
              <p className="text-xs font-semibold text-navy-900 leading-tight">{user?.fullName}</p>
              <p className="text-[11px] text-navy-500 capitalize">{user?.role}</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
