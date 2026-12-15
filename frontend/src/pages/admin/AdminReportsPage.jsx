import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Flag, Search, ShieldAlert } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, EmptyState, Loader } from '../../components/common';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminReasonModal from '../../components/admin/AdminReasonModal';
import { adminService } from '../../services/adminService';
import { formatDate } from '../../utils/formatters';

function getReportStatusVariant(status) {
  if (status === 'resolved') return 'success';
  if (status === 'dismissed') return 'default';
  if (status === 'under_review') return 'info';
  return 'warning';
}

function getAllowedModerationActions(report) {
  if (!report) return [];
  const options = [{ value: 'none', label: 'No additional moderation action (update status only)' }];
  if (report.source === 'review') {
    options.push({ value: 'hide_review', label: 'Hide reported review & recalculate rating' });
    options.push({ value: 'suspend_user', label: 'Suspend review author account' });
    options.push({ value: 'ban_user', label: 'Permanently ban review author account' });
    return options;
  }
  if (report.targetType === 'task') {
    options.push({ value: 'hide_task', label: 'Hide reported task from marketplace' });
    options.push({ value: 'remove_task', label: 'Remove reported task permanently' });
  }
  if (report.targetType === 'user' || report.targetUserId) {
    options.push({ value: 'suspend_user', label: 'Suspend reported user account' });
    options.push({ value: 'ban_user', label: 'Permanently ban reported user account' });
  }
  return options;
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState(null);
  const [source, setSource] = useState('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [triageTarget, setTriageTarget] = useState(null); // { report, nextStatus }
  const [moderationAction, setModerationAction] = useState('none');
  const [resolutionNote, setResolutionNote] = useState('');
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState('');

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminService.listReports({ page, limit: 15, source, status, search });
      setReports(data.reports);
      setSummary(data.summary || {});
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message || 'Unable to load reports.');
    } finally {
      setIsLoading(false);
    }
  }, [page, source, status, search]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const openTriageModal = (report, nextStatus) => {
    setActionError('');
    setModerationAction('none');
    setResolutionNote(report.resolutionNote || '');
    setTriageTarget({ report, nextStatus });
  };

  const handleConfirmTriage = async ({ reason, durationDays }) => {
    if (!triageTarget?.report) return;
    setIsMutating(true);
    setActionError('');
    try {
      await adminService.resolveReport(triageTarget.report.id, {
        source: triageTarget.report.source,
        status: triageTarget.nextStatus,
        reason,
        resolutionNote: resolutionNote.trim(),
        moderationAction,
        ...(moderationAction === 'suspend_user' && durationDays ? { suspensionDays: durationDays } : {}),
      });
      setTriageTarget(null);
      await loadReports();
    } catch (err) {
      setActionError(err.message || 'Unable to update report.');
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <DashboardLayout
      title="Reports & Complaints"
      subtitle="Unified moderation queue combining general safety reports and separate review reports"
    >
      {/* Summary Counters */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="warning" size="md">
          Pending: {summary.pending ?? 0}
        </Badge>
        <Badge variant="info" size="md">
          Under Review: {summary.underReview ?? 0}
        </Badge>
        <Badge variant="success" size="md">
          Resolved: {summary.resolved ?? 0}
        </Badge>
        <Badge variant="default" size="md">
          General: {summary.generalCount ?? 0} • Review Reports: {summary.reviewReportCount ?? 0}
        </Badge>
      </div>

      {/* Filters */}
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
            placeholder="Search by reason, category, reporter, or target..."
            className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white pl-10 pr-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
          />
        </div>
        <select
          aria-label="Filter by report source"
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Sources</option>
          <option value="general">General Reports (Users/Tasks/Orders/Chat)</option>
          <option value="review">Review Reports</option>
        </select>
        <select
          aria-label="Filter by report status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="under_review">Under Review</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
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
        <Loader label="Loading reports queue..." />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="No reports found"
          description="No pending or archived complaints match the selected filters."
        />
      ) : (
        <section className="card-surface p-4 sm:p-6 space-y-4">
          <div className="divide-y divide-navy-100 dark:divide-night-border">
            {reports.map((rep) => (
              <div
                key={`${rep.source}-${rep.id}`}
                className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={getReportStatusVariant(rep.status)} size="sm" dot className="capitalize">
                      {rep.status.replaceAll('_', ' ')}
                    </Badge>
                    <Badge variant="primary" size="sm" className="capitalize">
                      {rep.source === 'review' ? 'Review Report' : `${rep.targetType} Report`}
                    </Badge>
                    <span className="text-xs font-medium text-navy-500 dark:text-night-muted">
                      {rep.category.replaceAll('_', ' ')}
                    </span>
                  </div>

                  <p className="font-semibold text-navy-900 dark:text-night-text">{rep.reason}</p>
                  {rep.details && (
                    <p className="text-xs sm:text-sm text-navy-700 dark:text-slate-300">
                      {rep.details}
                    </p>
                  )}
                  <p className="text-xs text-navy-500 dark:text-night-muted">
                    Target: <span className="font-medium">{rep.targetSummary?.label}</span> •
                    Reporter: {rep.reporter?.name} ({rep.reporter?.email || 'participant'}) •{' '}
                    {formatDate(rep.createdAt)}
                  </p>
                  {rep.targetSummary?.snippet && (
                    <p className="rounded-lg bg-navy-50 dark:bg-night-surface px-3 py-2 text-xs text-navy-700 dark:text-slate-300 italic">
                      &ldquo;{rep.targetSummary.snippet}&rdquo;
                    </p>
                  )}
                  {rep.actionTaken && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      Action taken: {rep.actionTaken.replaceAll('_', ' ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rep.status === 'pending' && rep.source === 'general' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openTriageModal(rep, 'under_review')}
                    >
                      Mark Under Review
                    </Button>
                  )}
                  {rep.status !== 'resolved' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => openTriageModal(rep, 'resolved')}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    >
                      Resolve
                    </Button>
                  )}
                  {rep.status !== 'dismissed' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => openTriageModal(rep, 'dismissed')}
                      leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                    >
                      Dismiss
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <AdminPagination pagination={pagination} onPageChange={setPage} />
        </section>
      )}

      <AdminReasonModal
        isOpen={Boolean(triageTarget)}
        onClose={() => !isMutating && setTriageTarget(null)}
        onConfirm={handleConfirmTriage}
        title={
          triageTarget?.nextStatus === 'resolved'
            ? 'Resolve Report'
            : triageTarget?.nextStatus === 'dismissed'
              ? 'Dismiss Report'
              : 'Mark Report Under Review'
        }
        description={triageTarget?.report?.targetSummary?.label}
        confirmLabel="Save Decision"
        confirmVariant={triageTarget?.nextStatus === 'dismissed' ? 'outline' : 'primary'}
        showDurationDays={moderationAction === 'suspend_user'}
        isSubmitting={isMutating}
        error={actionError}
      >
        {triageTarget?.nextStatus === 'resolved' && (
          <div>
            <label
              htmlFor="report-mod-action"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Moderation Action
            </label>
            <select
              id="report-mod-action"
              value={moderationAction}
              onChange={(e) => setModerationAction(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            >
              {getAllowedModerationActions(triageTarget?.report).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label
            htmlFor="report-resolution-note"
            className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
          >
            Resolution Note (Optional)
          </label>
          <input
            id="report-resolution-note"
            type="text"
            maxLength={500}
            value={resolutionNote}
            onChange={(e) => setResolutionNote(e.target.value)}
            placeholder="Internal investigation summary..."
            className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text"
          />
        </div>
      </AdminReasonModal>
    </DashboardLayout>
  );
}
