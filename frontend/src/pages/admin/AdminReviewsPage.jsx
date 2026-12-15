import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, EyeOff, Flag, RotateCcw, Search, Star } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, EmptyState, Loader } from '../../components/common';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminReasonModal from '../../components/admin/AdminReasonModal';
import { adminService } from '../../services/adminService';
import { formatDate } from '../../utils/formatters';

function getVisibilityBadgeVariant(status) {
  if (status === 'hidden_by_moderation') return 'danger';
  if (status === 'pending_counterpart') return 'warning';
  return 'success';
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [visibilityStatus, setVisibilityStatus] = useState('all');
  const [reportedOnly, setReportedOnly] = useState('false');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [pendingAction, setPendingAction] = useState(null); // { review, action: 'hide'|'restore' }
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState('');

  const loadReviews = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminService.listReviews({
        page,
        limit: 15,
        visibilityStatus,
        reportedOnly,
        search,
      });
      setReviews(data.reviews);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message || 'Unable to load reviews.');
    } finally {
      setIsLoading(false);
    }
  }, [page, visibilityStatus, reportedOnly, search]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleConfirmModeration = async ({ reason }) => {
    if (!pendingAction?.review) return;
    setIsMutating(true);
    setActionError('');
    try {
      await adminService.moderateReview(pendingAction.review.id, {
        action: pendingAction.action,
        reason,
      });
      setPendingAction(null);
      await loadReviews();
    } catch (err) {
      setActionError(err.message || 'Unable to moderate review.');
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <DashboardLayout
      title="Review Moderation"
      subtitle="Hide abusive or fake reviews while preserving history and recalculating public ratings"
    >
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
            placeholder="Search comments or participant name/email..."
            className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white pl-10 pr-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
          />
        </div>
        <select
          aria-label="Filter by visibility status"
          value={visibilityStatus}
          onChange={(e) => {
            setVisibilityStatus(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Visibility States</option>
          <option value="published">Published</option>
          <option value="pending_counterpart">Pending Counterpart</option>
          <option value="hidden_by_moderation">Hidden by Moderation</option>
        </select>
        <select
          aria-label="Filter reported reviews"
          value={reportedOnly}
          onChange={(e) => {
            setReportedOnly(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="false">All Reviews</option>
          <option value="true">Reported Only</option>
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
        <Loader label="Loading reviews..." />
      ) : reviews.length === 0 ? (
        <EmptyState
          title="No matching reviews"
          description="No reviews match the selected moderation filters."
        />
      ) : (
        <section className="card-surface p-4 sm:p-6 space-y-4">
          <div className="divide-y divide-navy-100 dark:divide-night-border">
            {reviews.map((rev) => {
              const isHidden = rev.visibilityStatus === 'hidden_by_moderation';
              return (
                <div
                  key={rev.id}
                  className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-sm font-bold text-navy-900 dark:text-night-text">
                        <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                        {Number(rev.overallRating || 0).toFixed(1)}
                      </span>
                      <Badge variant={getVisibilityBadgeVariant(rev.visibilityStatus)} size="sm">
                        {rev.visibilityStatus.replaceAll('_', ' ')}
                      </Badge>
                      {rev.reportCount > 0 && (
                        <Badge variant="danger" size="sm">
                          <Flag className="h-3 w-3" /> {rev.reportCount} report(s)
                        </Badge>
                      )}
                      <span className="text-xs text-navy-500 dark:text-night-muted capitalize">
                        Role: {rev.reviewerRole}
                      </span>
                    </div>
                    <p className="text-xs text-navy-600 dark:text-night-muted">
                      Author: {rev.reviewerName} • Created {formatDate(rev.createdAt)}
                    </p>
                    <p className="text-sm text-navy-800 dark:text-slate-200">
                      {rev.comment || <span className="italic opacity-70">No written comment</span>}
                    </p>
                    {rev.moderationReason && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Moderation note: {rev.moderationReason}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    {isHidden ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setActionError('');
                          setPendingAction({ review: rev, action: 'restore' });
                        }}
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      >
                        Restore Review
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setActionError('');
                          setPendingAction({ review: rev, action: 'hide' });
                        }}
                        leftIcon={<EyeOff className="h-3.5 w-3.5" />}
                      >
                        Hide Review
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <AdminPagination pagination={pagination} onPageChange={setPage} />
        </section>
      )}

      <AdminReasonModal
        isOpen={Boolean(pendingAction)}
        onClose={() => !isMutating && setPendingAction(null)}
        onConfirm={handleConfirmModeration}
        title={pendingAction?.action === 'hide' ? 'Hide Review from Public View' : 'Restore Review'}
        description="Hiding or restoring immediately recalculates the recipient user's average rating and review count."
        confirmLabel={pendingAction?.action === 'hide' ? 'Hide Review' : 'Restore Review'}
        confirmVariant={pendingAction?.action === 'hide' ? 'danger' : 'primary'}
        isSubmitting={isMutating}
        error={actionError}
      />
    </DashboardLayout>
  );
}
