import React from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PublicLayout } from '../../components/layout';
import { Button } from '../../components/common';
import { TaskMarketplaceView } from '../../components/marketplace';
import { useAuth } from '../../hooks/useAuth';
import { USER_ROLES } from '../../utils/constants';

export default function ExploreTasksPage() {
  const { user, isAuthenticated } = useAuth();
  const postTaskTarget =
    isAuthenticated && user?.role === USER_ROLES.CLIENT
      ? '/client/tasks/create'
      : '/register?role=client';

  return (
    <PublicLayout>
      <section className="border-b border-navy-200/80 dark:border-night-border bg-white dark:bg-night-surface">
        <div className="container-app py-8 sm:py-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              Task Marketplace
            </p>
            <h1 className="text-2xl font-bold text-navy-900 dark:text-night-text sm:text-3xl">Explore Open Tasks</h1>
            <p className="max-w-2xl text-sm sm:text-base text-navy-600 dark:text-night-muted">
              Browse coding projects, presentation decks, handwritten lab copies, engineering
              drawings, and creative student gigs.
            </p>
          </div>

          <Link to={postTaskTarget} className="w-full sm:w-auto shrink-0">
            <Button variant="navy" fullWidth leftIcon={<Plus className="h-4 w-4" />}>
              Post a Task
            </Button>
          </Link>
        </div>
      </section>

      <section className="container-app py-6 sm:py-10">
        <TaskMarketplaceView />
      </section>
    </PublicLayout>
  );
}
