import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Lock, ScrollText, Search } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, EmptyState, Loader } from '../../components/common';
import AdminPagination from '../../components/admin/AdminPagination';
import { adminService } from '../../services/adminService';
import { formatDate } from '../../utils/formatters';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [action, setAction] = useState('all');
  const [targetType, setTargetType] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminService.listAuditLogs({
        page,
        limit: 20,
        action,
        targetType,
        search,
      });
      setLogs(data.logs);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message || 'Unable to load audit logs.');
    } finally {
      setIsLoading(false);
    }
  }, [page, action, targetType, search]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <DashboardLayout
      title="Admin Audit Logs"
      subtitle="Append-only security record of all moderation actions and settings updates"
    >
      <div className="flex items-start gap-2.5 rounded-xl border border-navy-200 bg-white px-4 py-3 text-xs sm:text-sm text-navy-700 dark:border-night-border dark:bg-night-card dark:text-slate-300">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
        <span>
          Audit logs are strictly append-only and immutable. Entries cannot be modified or deleted
          through the Admin Panel API or interface.
        </span>
      </div>

      <section className="card-surface p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400 dark:text-night-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by reason, admin email, or action..."
            className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white pl-10 pr-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
          />
        </div>
        <select
          aria-label="Filter by target type"
          value={targetType}
          onChange={(e) => {
            setTargetType(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Target Types</option>
          <option value="user">User</option>
          <option value="task">Task</option>
          <option value="review">Review</option>
          <option value="report">Report</option>
          <option value="review_report">Review Report</option>
          <option value="announcement">Announcement</option>
          <option value="settings">Settings</option>
        </select>
        <select
          aria-label="Filter by action"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Actions</option>
          <option value="user_suspended">User Suspended</option>
          <option value="user_banned">User Banned</option>
          <option value="user_reactivated">User Reactivated</option>
          <option value="user_sessions_revoked">Sessions Revoked</option>
          <option value="task_hidden">Task Hidden</option>
          <option value="task_removed">Task Removed</option>
          <option value="task_restored">Task Restored</option>
          <option value="review_hidden">Review Hidden</option>
          <option value="review_restored">Review Restored</option>
          <option value="report_resolved">Report Resolved</option>
          <option value="review_report_resolved">Review Report Resolved</option>
          <option value="announcement_created">Announcement Created</option>
          <option value="settings_updated">Settings Updated</option>
        </select>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <Loader label="Loading audit trail..." />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No audit records match"
          description="Try resetting your filters to inspect all recorded administrative events."
        />
      ) : (
        <section className="card-surface p-4 sm:p-6 space-y-4">
          <div className="divide-y divide-navy-100 dark:divide-night-border">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary" size="sm">
                      {entry.action.replaceAll('_', ' ')}
                    </Badge>
                    <Badge variant="default" size="sm" className="capitalize">
                      {entry.targetType.replaceAll('_', ' ')}: {String(entry.targetId).slice(-8)}
                    </Badge>
                  </div>
                  <p className="text-sm text-navy-900 dark:text-night-text">{entry.reason}</p>
                  <p className="text-xs text-navy-500 dark:text-night-muted">
                    Admin: {entry.adminEmail || entry.adminName}
                    {entry.ipAddress ? ` • IP: ${entry.ipAddress}` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-navy-500 dark:text-night-muted">
                  {formatDate(entry.createdAt)}
                </span>
              </div>
            ))}
          </div>
          <AdminPagination pagination={pagination} onPageChange={setPage} />
        </section>
      )}
    </DashboardLayout>
  );
}
