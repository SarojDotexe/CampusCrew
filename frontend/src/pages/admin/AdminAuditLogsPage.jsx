import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronRight,
  Lock,
  ScrollText,
  Search,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, EmptyState, Loader, Modal } from '../../components/common';
import AdminPagination from '../../components/admin/AdminPagination';
import { adminService } from '../../services/adminService';
import { formatDateTime } from '../../utils/formatters';

function formatMetadataValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

function formatTargetChip(entry) {
  const typeLabel = String(entry.targetType || '').replaceAll('_', ' ');
  if (entry.targetLabel && !entry.targetLabel.startsWith('#')) {
    return `${typeLabel}: ${entry.targetLabel}`;
  }
  return `${typeLabel}: ${String(entry.targetId || '').slice(-8)}`;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [action, setAction] = useState('all');
  const [targetType, setTargetType] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);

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

  const metadataEntries = selectedLog?.metadata
    ? Object.entries(selectedLog.metadata).filter(
        ([, val]) => val !== undefined && val !== '' && val !== null
      )
    : [];

  return (
    <DashboardLayout
      title="Admin Audit Logs"
      subtitle="Append-only security record of all moderation actions and settings updates"
    >
      <div className="flex items-start gap-2.5 rounded-xl border border-navy-200 bg-white px-4 py-3 text-xs sm:text-sm text-navy-700 dark:border-night-border dark:bg-night-card dark:text-slate-300">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
        <span>
          Audit logs are strictly append-only and immutable. Click any entry to inspect full target
          details, metadata changes, and request context.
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
            placeholder="Search by reason, target user email/name, or admin..."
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
          <option value="announcement_deactivated">Announcement Deactivated</option>
          <option value="settings_updated">Settings Updated</option>
          <option value="admin_provisioned">Admin Provisioned</option>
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
        <section className="card-surface p-2 sm:p-4 space-y-2">
          <div className="divide-y divide-navy-100 dark:divide-night-border">
            {logs.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedLog(entry)}
                className="w-full text-left flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl px-3 py-3.5 transition-colors hover:bg-navy-50/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-night-hover"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary" size="sm">
                      {entry.action.replaceAll('_', ' ')}
                    </Badge>
                    <Badge variant="default" size="sm">
                      {formatTargetChip(entry)}
                    </Badge>
                  </div>
                  <p className="text-sm text-navy-900 dark:text-night-text line-clamp-2">
                    {entry.reason}
                  </p>
                  <p className="text-xs text-navy-500 dark:text-night-muted">
                    Admin: {entry.adminEmail || entry.adminName}
                    {entry.ipAddress ? ` • IP: ${entry.ipAddress}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <span className="text-xs text-navy-500 dark:text-night-muted whitespace-nowrap">
                    {formatDateTime(entry.createdAt)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-navy-400 dark:text-night-muted" />
                </div>
              </button>
            ))}
          </div>
          <div className="px-2 pb-1">
            <AdminPagination pagination={pagination} onPageChange={setPage} />
          </div>
        </section>
      )}

      {/* Detailed Audit Inspection Modal */}
      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Audit Log Details"
        description={
          selectedLog ? `${selectedLog.action.replaceAll('_', ' ')} • ${formatDateTime(selectedLog.createdAt)}` : undefined
        }
        size="lg"
        footer={
          <Button type="button" variant="outline" onClick={() => setSelectedLog(null)}>
            Close
          </Button>
        }
      >
        {selectedLog && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-navy-50 dark:bg-night-surface p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  Action
                </p>
                <p className="mt-0.5 font-semibold text-navy-900 dark:text-night-text capitalize">
                  {selectedLog.action.replaceAll('_', ' ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  Timestamp
                </p>
                <p className="mt-0.5 font-medium text-navy-900 dark:text-night-text">
                  {formatDateTime(selectedLog.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  Performed By
                </p>
                <p className="mt-0.5 font-medium text-navy-900 dark:text-night-text">
                  {selectedLog.adminName} ({selectedLog.adminEmail || 'N/A'})
                </p>
                <p className="text-xs text-navy-500 dark:text-night-muted break-all">
                  Admin ID: {selectedLog.adminId}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  Target
                </p>
                <p className="mt-0.5 font-semibold text-navy-900 dark:text-night-text">
                  {selectedLog.targetLabel || `${selectedLog.targetType} #${selectedLog.targetId}`}
                </p>
                <p className="text-xs text-navy-500 dark:text-night-muted break-all">
                  Type: {selectedLog.targetType} • ID: {selectedLog.targetId}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-navy-200 dark:border-night-border p-4 space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                Recorded Reason
              </p>
              <p className="text-sm text-navy-900 dark:text-night-text whitespace-pre-wrap">
                {selectedLog.reason}
              </p>
            </div>

            {selectedLog.targetSummary && (
              <div className="rounded-xl border border-navy-200 dark:border-night-border p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  Current Target Details
                </p>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {Object.entries(selectedLog.targetSummary).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-navy-50/70 dark:bg-night-surface px-3 py-2">
                      <dt className="font-medium text-navy-500 dark:text-night-muted capitalize">
                        {k.replace(/([A-Z])/g, ' $1')}
                      </dt>
                      <dd className="mt-0.5 font-semibold text-navy-900 dark:text-night-text break-all">
                        {formatMetadataValue(v)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="rounded-xl border border-navy-200 dark:border-night-border p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                Change Metadata & Request Context
              </p>
              {metadataEntries.length === 0 ? (
                <p className="text-xs text-navy-500 dark:text-night-muted">No extra metadata.</p>
              ) : (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {metadataEntries.map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-navy-50/70 dark:bg-night-surface px-3 py-2">
                      <dt className="font-medium text-navy-500 dark:text-night-muted capitalize">
                        {k.replace(/([A-Z])/g, ' $1')}
                      </dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-navy-900 dark:text-night-text whitespace-pre-wrap break-all">
                        {formatMetadataValue(v)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="pt-2 border-t border-navy-100 dark:border-night-border text-xs text-navy-500 dark:text-night-muted space-y-1">
                <p>
                  <span className="font-medium text-navy-700 dark:text-slate-300">IP Address:</span>{' '}
                  {selectedLog.ipAddress || 'Not captured (CLI / local script)'}
                </p>
                {selectedLog.userAgent && (
                  <p className="break-all">
                    <span className="font-medium text-navy-700 dark:text-slate-300">
                      User Agent:
                    </span>{' '}
                    {selectedLog.userAgent}
                  </p>
                )}
                <p className="break-all">
                  <span className="font-medium text-navy-700 dark:text-slate-300">Log ID:</span>{' '}
                  {selectedLog.id}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
