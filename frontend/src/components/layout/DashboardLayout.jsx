import React, { useState } from 'react';
import DashboardSidebar from './DashboardSidebar';
import PlatformBanner from './PlatformBanner';
import { DashboardHeader } from '../dashboard';

/**
 * Shared responsive shell for Client and Freelancer dashboards.
 */
export default function DashboardLayout({ title, subtitle, action, children }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-navy-50 text-navy-900 dark:bg-night-bg dark:text-night-text">
      <DashboardSidebar
        isMobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          title={title}
          subtitle={subtitle}
          action={action}
          onOpenSidebar={() => setMobileSidebarOpen(true)}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <PlatformBanner compact />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
