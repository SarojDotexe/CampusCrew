import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Flag,
  FolderKanban,
  RefreshCw,
  ScrollText,
  Star,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { StatCard } from '../../components/dashboard';
import { Badge, Button, EmptyState, Loader } from '../../components/common';
import { adminService } from '../../services/adminService';
import { formatDateTime } from '../../utils/formatters';

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminService.getDashboard();
      setDashboard(data);
    } catch (err) {
      setError(err.message || 'Unable to load admin overview.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const m = dashboard?.metrics || {};
  const recentLogs = dashboard?.recentAuditLogs || [];

  return (
    <DashboardLayout
      title="Admin Overview"
      subtitle="Platform health, marketplace volume, and safety moderation queue"
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadDashboard}
          isLoading={isLoading}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Refresh
        </Button>
      }
    >
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading && !dashboard ? (
        <Loader label="Loading platform telemetry..." />
      ) : (
        <>
          {/* KPI Metric Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="Total Users"
              value={m.users?.total ?? 0}
              sublabel={`${m.users?.clients ?? 0} clients • ${m.users?.freelancers ?? 0} freelancers • ${(m.users?.suspended ?? 0) + (m.users?.banned ?? 0)} moderated`}
              icon={Users}
              tone="brand"
            />
            <StatCard
              label="Marketplace Tasks"
              value={m.tasks?.total ?? 0}
              sublabel={`${m.tasks?.open ?? 0} open • ${m.tasks?.physical ?? 0} physical • ${(m.tasks?.hidden ?? 0) + (m.tasks?.removed ?? 0)} hidden/removed`}
              icon={FolderKanban}
              tone="navy"
            />
            <StatCard
              label="Orders (Read-Only)"
              value={m.orders?.total ?? 0}
              sublabel={`${m.orders?.active ?? 0} active/submitted • ${m.orders?.completed ?? 0} completed`}
              icon={Briefcase}
              tone="emerald"
            />
            <StatCard
              label="Published Reviews"
              value={m.reviews?.published ?? 0}
              sublabel={`${m.reviews?.total ?? 0} total • ${m.reviews?.hidden ?? 0} hidden by moderation`}
              icon={Star}
              tone="amber"
            />
            <StatCard
              label="Pending Reports"
              value={m.reports?.pending ?? 0}
              sublabel={`${(m.reports?.pendingGeneral ?? 0) + (m.reports?.underReviewGeneral ?? 0)} general • ${m.reports?.openReviewReports ?? 0} review reports`}
              icon={Flag}
              tone="amber"
            />
            <div className="card-surface p-5 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  Quick Actions
                </p>
                <p className="mt-1 text-sm text-navy-700 dark:text-slate-300">
                  Jump directly to active moderation queues or system controls.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/admin/reports">
                  <Button size="sm" variant="primary">
                    Triage Reports
                  </Button>
                </Link>
                <Link to="/admin/users">
                  <Button size="sm" variant="outline">
                    Manage Users
                  </Button>
                </Link>
                <Link to="/admin/settings">
                  <Button size="sm" variant="outline">
                    Settings
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          {/* Recent Admin Activity */}
          <section className="card-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScrollText className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                <h2 className="text-base font-bold text-navy-900 dark:text-night-text">
                  Recent Admin Audit Activity
                </h2>
              </div>
              <Link
                to="/admin/audit-logs"
                className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
              >
                View full immutable log &rarr;
              </Link>
            </div>

            {recentLogs.length === 0 ? (
              <EmptyState
                title="No audit activity yet"
                description="Administrative moderation and configuration changes will appear here automatically."
              />
            ) : (
              <div className="divide-y divide-navy-100 dark:divide-night-border">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="primary" size="sm">
                          {log.action.replaceAll('_', ' ')}
                        </Badge>
                        <span className="text-xs font-medium text-navy-500 dark:text-night-muted capitalize">
                          {log.targetType.replaceAll('_', ' ')}
                          {log.targetLabel ? `: ${log.targetLabel}` : ''}
                        </span>
                      </div>
                      <p className="text-sm text-navy-900 dark:text-night-text line-clamp-1">
                        {log.reason}
                      </p>
                      <p className="text-xs text-navy-500 dark:text-night-muted">
                        By {log.adminEmail || log.adminName}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-navy-500 dark:text-night-muted">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
