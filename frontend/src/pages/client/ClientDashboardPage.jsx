import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  Inbox,
  Plus,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { ActivityCard, StatCard } from '../../components/dashboard';
import { PendingReviewsBanner } from '../../components/marketplace';
import { Avatar, Badge, Button, EmptyState, Loader } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { dashboardService } from '../../services/dashboardService';
import { formatCurrency, formatDeadlineCountdown, getStatusBadgeVariant } from '../../utils/formatters';

export default function ClientDashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadOverview() {
      try {
        const data = await dashboardService.getClientOverview(user.id);
        if (active) setOverview(data);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadOverview();
    return () => {
      active = false;
    };
  }, [user.id]);

  return (
    <DashboardLayout
      title="Client Overview"
      subtitle={`Welcome back, ${user?.fullName}`}
      action={
        <Link to="/client/tasks/create">
          <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
            <span className="hidden sm:inline">Post Task</span>
            <span className="sm:hidden">Post</span>
          </Button>
        </Link>
      }
    >
      {isLoading ? (
        <Loader label="Loading your client overview..." />
      ) : (
        <>
          <PendingReviewsBanner />

          {/* Quick Banner */}
          <section className="card-surface flex flex-col gap-4 bg-white dark:bg-night-card p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">
                Need help with an assignment, drawing sheet, or coding project?
              </h2>
              <p className="text-sm text-navy-600 dark:text-night-muted">
                Post your task requirements and start receiving proposals from verified peers.
              </p>
            </div>
            <Link to="/client/tasks/create" className="w-full shrink-0 sm:w-auto">
              <Button variant="navy" fullWidth leftIcon={<Plus className="h-4 w-4" />}>
                Post a Task
              </Button>
            </Link>
          </section>

          {/* Statistics Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Tasks Posted"
              value={overview?.stats.totalTasks ?? 0}
              sublabel="Across all categories"
              icon={ClipboardList}
              tone="navy"
            />
            <StatCard
              label="Active Tasks"
              value={overview?.stats.activeTasks ?? 0}
              sublabel="Open or in progress"
              icon={FolderKanban}
              tone="brand"
            />
            <StatCard
              label="Completed Tasks"
              value={overview?.stats.completedTasks ?? 0}
              sublabel="Successfully delivered"
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label="Pending Proposals"
              value={overview?.stats.pendingProposals ?? 0}
              sublabel="Awaiting your review"
              icon={Inbox}
              tone="amber"
            />
          </section>

          {/* Recent Tasks & Recent Proposals */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Recent Tasks */}
            <section className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">Recent Tasks</h2>
                <Link
                  to="/client/tasks"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {overview?.recentTasks?.length === 0 ? (
                <EmptyState
                  title="No tasks posted yet"
                  description="Create your first student task to start receiving proposals."
                  action={
                    <Link to="/client/tasks/create">
                      <Button size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                        Post a Task
                      </Button>
                    </Link>
                  }
                  className="border-0 bg-navy-50/60 dark:bg-night-surface py-8 shadow-none"
                />
              ) : (
                <div className="space-y-3">
                  {overview.recentTasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-xl border border-navy-200/80 dark:border-night-border bg-navy-50/40 dark:bg-night-surface p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant={getStatusBadgeVariant(task.status)} size="sm" dot>
                          {task.status}
                        </Badge>
                        <span className="text-sm font-bold text-navy-900 dark:text-night-text">
                          {formatCurrency(task.budget)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-navy-900 dark:text-night-text">{task.title}</h3>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-navy-500 dark:text-night-muted">
                        <span>{task.category}</span>
                        <span>
                          {task.proposalCount} proposals • {formatDeadlineCountdown(task.deadline)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Proposals */}
            <section className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">Recent Proposals</h2>
                <Link
                  to="/client/proposals"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
                >
                  Manage <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {overview?.recentProposals?.length === 0 ? (
                <EmptyState
                  title="No proposals received yet"
                  description="Proposals submitted by student freelancers on your open tasks will show up here."
                  className="border-0 bg-navy-50/60 dark:bg-night-surface py-8 shadow-none"
                />
              ) : (
                <div className="space-y-3">
                  {overview.recentProposals.map((proposal) => (
                    <div
                      key={proposal.id}
                      className="rounded-xl border border-navy-200/80 dark:border-night-border bg-navy-50/40 dark:bg-night-surface p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar
                            src={proposal.freelancerAvatar}
                            name={proposal.freelancerName}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-navy-900 dark:text-night-text">
                              {proposal.freelancerName}
                            </p>
                            <p className="truncate text-xs text-navy-500 dark:text-night-muted">
                              {proposal.freelancerCollege}
                            </p>
                          </div>
                        </div>
                        <Badge variant={getStatusBadgeVariant(proposal.status)} size="sm">
                          {proposal.status}
                        </Badge>
                      </div>
                      <p className="truncate text-xs font-medium text-navy-700 dark:text-slate-300">
                        Task: {proposal.taskTitle}
                      </p>
                      <div className="flex items-center justify-between text-xs text-navy-600 dark:text-night-muted">
                        <span className="font-semibold text-navy-900 dark:text-night-text">
                          {formatCurrency(proposal.proposedPrice)}
                        </span>
                        <span>Delivery in {proposal.deliveryDays} days</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <ActivityCard items={overview?.activity || []} />
        </>
      )}
    </DashboardLayout>
  );
}
