import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Compass,
  IndianRupee,
  Send,
  Sparkles,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { ActivityCard, StatCard } from '../../components/dashboard';
import { PendingReviewsBanner } from '../../components/marketplace';
import { Badge, Button, EmptyState, Loader } from '../../components/common';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { dashboardService } from '../../services/dashboardService';
import { formatCurrency, formatDeadlineCountdown } from '../../utils/formatters';

export default function FreelancerDashboardPage() {
  const { user } = useAuth();
  const {
    acceptedProposalsCount,
    recentAcceptedProposals,
    markProposalsSeen,
    subscribeToProposals,
  } = useRealtime();
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadOverview() {
      try {
        const data = await dashboardService.getFreelancerOverview(user);
        if (active) setOverview(data);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadOverview();
    const unsubscribe = subscribeToProposals(() => {
      loadOverview();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, subscribeToProposals]);

  return (
    <DashboardLayout
      title="Freelancer Overview"
      subtitle={`Welcome back, ${user?.fullName}`}
      action={
        <Link to="/freelancer/explore">
          <Button variant="primary" size="sm" leftIcon={<Compass className="h-4 w-4" />}>
            <span className="hidden sm:inline">Browse Tasks</span>
            <span className="sm:hidden">Browse</span>
          </Button>
        </Link>
      }
    >
      {isLoading ? (
        <Loader label="Loading your freelancer workspace..." />
      ) : (
        <>
          <PendingReviewsBanner />

          {acceptedProposalsCount > 0 && (
            <section
              role="status"
              className="flex flex-col gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-emerald-950 dark:text-emerald-100 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="space-y-0.5 text-sm">
                  <p className="font-semibold">
                    {recentAcceptedProposals[0]?.agreementStatus === 'Pending Freelancer Confirmation'
                      ? 'Agreement confirmation requested!'
                      : acceptedProposalsCount === 1
                        ? 'Your proposal was accepted!'
                        : `${acceptedProposalsCount} proposals need your attention!`}
                  </p>
                  {recentAcceptedProposals[0]?.taskTitle && (
                    <p className="text-xs text-emerald-800 dark:text-emerald-200/90">
                      Project: {recentAcceptedProposals[0].taskTitle} &bull;{' '}
                      {recentAcceptedProposals[0]?.agreementStatus ===
                      'Pending Freelancer Confirmation'
                        ? 'Review terms and confirm to unlock pickup details.'
                        : 'Order and chat are now active.'}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to={
                    recentAcceptedProposals[0]?.agreementStatus ===
                    'Pending Freelancer Confirmation'
                      ? '/freelancer/proposals'
                      : '/freelancer/projects'
                  }
                  onClick={markProposalsSeen}
                >
                  <Button variant="primary" size="sm">
                    {recentAcceptedProposals[0]?.agreementStatus ===
                    'Pending Freelancer Confirmation'
                      ? 'Review & Confirm'
                      : 'View Active Projects'}
                  </Button>
                </Link>
                <Link to="/freelancer/messages" onClick={markProposalsSeen}>
                  <Button variant="outline" size="sm">
                    Open Chat
                  </Button>
                </Link>
                <button
                  type="button"
                  onClick={markProposalsSeen}
                  className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline px-2 py-1"
                >
                  Dismiss
                </button>
              </div>
            </section>
          )}

          {/* Statistics Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Proposals"
              value={overview?.stats.totalProposals ?? 0}
              sublabel="Submitted across open tasks"
              icon={Send}
              tone="brand"
            />
            <StatCard
              label="Active Projects"
              value={overview?.stats.activeProjects ?? 0}
              sublabel="Currently in progress"
              icon={Briefcase}
              tone="navy"
            />
            <StatCard
              label="Completed Projects"
              value={overview?.stats.completedProjects ?? 0}
              sublabel="Verified deliveries"
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label="Your Earnings"
              value={formatCurrency(overview?.stats.estimatedEarnings ?? 0)}
              sublabel="Expected from completed work • Payments not active"
              icon={IndianRupee}
              tone="amber"
            />
          </section>

          {/* Profile Completion Indicator + Browse CTA */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="card-surface p-5 space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">
                    Profile Completion Indicator
                  </h2>
                  <p className="text-xs text-navy-500 dark:text-night-muted">
                    Complete student profiles earn higher trust from clients.
                  </p>
                </div>
                <Badge variant={overview?.profileCompletion === 100 ? 'success' : 'primary'} dot>
                  {overview?.profileCompletion ?? 0}% Complete
                </Badge>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-navy-100 dark:bg-night-surface">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-300"
                  style={{ width: `${overview?.profileCompletion ?? 0}%` }}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {(overview?.profileChecklist || []).map((item) => (
                  <Badge key={item.label} variant={item.done ? 'success' : 'default'} size="sm">
                    {item.done ? '✓ ' : '○ '}
                    {item.label}
                  </Badge>
                ))}
              </div>

              <div className="pt-1">
                <Link to="/freelancer/profile">
                  <Button variant="outline" size="sm">
                    {overview?.profileCompletion === 100 ? 'View / Edit Profile' : 'Complete Profile'}
                  </Button>
                </Link>
              </div>
            </div>

            <div className="card-surface flex flex-col justify-between bg-navy-900 dark:bg-night-card p-5 text-white dark:text-night-text">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-800 dark:bg-brand-500/15 px-2.5 py-1 text-xs font-medium text-brand-200 dark:text-brand-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  New Opportunities
                </span>
                <h2 className="text-lg font-bold text-white dark:text-night-text">Find Your Next Campus Project</h2>
                <p className="text-xs sm:text-sm text-navy-300 dark:text-night-muted leading-relaxed">
                  Explore coding tasks, presentation decks, handwritten lab copies, and
                  engineering drawing requests.
                </p>
              </div>

              <Link to="/freelancer/explore" className="mt-5 block">
                <Button
                  variant="primary"
                  fullWidth
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Browse Tasks
                </Button>
              </Link>
            </div>
          </section>

          {/* Recommended Tasks */}
          <section className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">Recommended Tasks</h2>
                <p className="text-xs text-navy-500 dark:text-night-muted">
                  Matched against your skills and recently posted open tasks
                </p>
              </div>
              <Link
                to="/freelancer/explore"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
              >
                Explore all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {overview?.recommendedTasks?.length === 0 ? (
              <EmptyState
                title="No open tasks available right now"
                description="Check back soon for new student opportunities."
                className="border-0 bg-navy-50/60 dark:bg-night-surface py-8 shadow-none"
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {overview.recommendedTasks.map((task) => (
                  <article
                    key={task.id}
                    className="rounded-xl border border-navy-200/80 dark:border-night-border bg-navy-50/40 dark:bg-night-surface p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="primary" size="sm">
                          {task.category}
                        </Badge>
                        <span className="text-sm font-bold text-navy-900 dark:text-night-text">
                          {formatCurrency(task.budget)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-navy-900 dark:text-night-text line-clamp-2">
                        {task.title}
                      </h3>
                      <p className="text-xs text-navy-600 dark:text-night-muted line-clamp-2">{task.description}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-navy-200/60 dark:border-night-border pt-3 text-xs text-navy-500 dark:text-night-muted">
                      <span>{formatDeadlineCountdown(task.deadline)}</span>
                      <Link to={`/tasks/${task.id}`}>
                        <Button variant="outline" size="sm">
                          View Task
                        </Button>
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <ActivityCard items={overview?.activity || []} />
        </>
      )}
    </DashboardLayout>
  );
}
