import React from 'react';
import { Clock, Edit3, EyeOff, Flag, Lock, Star } from 'lucide-react';
import { Badge, Button } from '../common';
import { CATEGORY_LABELS } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

function formatRemainingWindow(hoursRemaining, expiresAt) {
  if (hoursRemaining == null) return '';
  if (hoursRemaining <= 0) return 'Closing soon';
  if (hoursRemaining <= 24) return `${hoursRemaining}h left`;
  const days = Math.ceil(hoursRemaining / 24);
  if (days <= 1) return '1 day left';
  return expiresAt ? `${days} days left (ends ${formatDate(expiresAt)})` : `${days} days left`;
}

/**
 * Shared completed-order two-way double-blind review panel used in ClientTasksPage and FreelancerProjectsPage.
 */
export default function OrderReviewSection({
  order,
  counterpartName,
  onOpenReview,
  onEditReview,
  onReportReview,
}) {
  if (!order || order.status !== 'Completed') return null;

  const summary = order.reviewSummary;
  if (!summary) return null;

  const {
    canReview,
    canEdit,
    hasReviewed,
    counterpartReviewed,
    isRevealed,
    windowOpen,
    hoursRemaining,
    reviewWindowExpiresAt,
    myReview,
    receivedReview,
  } = summary;

  const remainingText = formatRemainingWindow(hoursRemaining, reviewWindowExpiresAt);

  return (
    <div className="rounded-xl border border-navy-200/80 bg-navy-50/60 p-4 space-y-3 dark:border-night-border dark:bg-night-surface">
      {/* 1. User has not submitted yet and window is open */}
      {canReview && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs sm:text-sm font-semibold text-navy-900 dark:text-night-text">
                {counterpartReviewed
                  ? `${counterpartName} left you a review!`
                  : `Rate & review your experience with ${counterpartName}`}
              </p>
              {remainingText && (
                <Badge variant={hoursRemaining <= 24 ? 'warning' : 'primary'} size="sm">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {remainingText}
                  </span>
                </Badge>
              )}
            </div>
            <p className="text-xs text-navy-600 dark:text-night-muted">
              {counterpartReviewed
                ? 'Submit your review now to unlock and view both reviews immediately.'
                : 'Your ratings stay private until both sides submit or the 7-day window closes.'}
            </p>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => onOpenReview?.(order, summary)}
            leftIcon={<Star className="h-4 w-4" />}
            className="shrink-0"
          >
            Rate &amp; Review
          </Button>
        </div>
      )}

      {/* 2. Submitted & currently in double-blind hold */}
      {hasReviewed && !isRevealed && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info" size="sm">
                <span className="inline-flex items-center gap-1">
                  <EyeOff className="h-3 w-3" />
                  Submitted &amp; Sealed ({Number(myReview?.overallRating || 0).toFixed(1)} ★)
                </span>
              </Badge>
              {remainingText && (
                <span className="text-[11px] font-medium text-navy-500 dark:text-night-muted">
                  Auto-reveals in {remainingText}
                </span>
              )}
            </div>
            <p className="text-xs text-navy-600 dark:text-night-muted">
              Waiting for {counterpartName} to submit their review so both become visible on profiles.
            </p>
          </div>

          {canEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEditReview?.(order, myReview, summary)}
              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
              className="shrink-0"
            >
              Edit Review (Once)
            </Button>
          )}
        </div>
      )}

      {/* 3. Window expired without user reviewing */}
      {!hasReviewed && !windowOpen && !receivedReview && (
        <div className="flex items-center gap-2 text-xs text-navy-500 dark:text-night-muted">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>The 7-day review window for this completed order has closed.</span>
        </div>
      )}

      {/* 4. Published / Revealed reviews summary */}
      {isRevealed && (
        <div className="space-y-3">
          {myReview && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-navy-700 dark:text-slate-300">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                You rated {counterpartName}:{' '}
                <strong className="text-navy-900 dark:text-night-text">
                  {Number(myReview.overallRating || myReview.rating).toFixed(1)} / 5
                </strong>
              </span>
              <Badge variant="success" size="sm">
                Published
              </Badge>
            </div>
          )}

          {receivedReview ? (
            <div className="rounded-lg border border-amber-200/80 bg-white p-3.5 space-y-2 dark:border-amber-500/30 dark:bg-night-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300">
                  <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                  <span>
                    {counterpartName} rated you {Number(receivedReview.overallRating || receivedReview.rating).toFixed(1)} / 5
                  </span>
                </div>

                {onReportReview && (
                  <button
                    type="button"
                    onClick={() => onReportReview(receivedReview)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-navy-500 hover:text-rose-600 dark:text-night-muted dark:hover:text-rose-400 transition-colors"
                  >
                    <Flag className="h-3 w-3" />
                    Report
                  </button>
                )}
              </div>

              {receivedReview.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {receivedReview.tags.map((tag) => (
                    <Badge key={tag} variant="primary" size="sm">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}

              {receivedReview.categoryRatings && (
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-navy-600 dark:text-night-muted sm:grid-cols-3">
                  {Object.entries(receivedReview.categoryRatings).map(([key, score]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <span className="truncate">{CATEGORY_LABELS[key] || key}</span>
                      <span className="font-semibold text-navy-900 dark:text-night-text">{score}/5</span>
                    </div>
                  ))}
                </div>
              )}

              {receivedReview.comment && (
                <p className="text-xs sm:text-sm text-navy-700 dark:text-slate-300 leading-relaxed">
                  &ldquo;{receivedReview.comment}&rdquo;
                </p>
              )}
            </div>
          ) : (
            !hasReviewed && !windowOpen && (
              <p className="text-xs text-navy-500 dark:text-night-muted">
                The 7-day review window has closed and neither participant submitted a review.
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}
