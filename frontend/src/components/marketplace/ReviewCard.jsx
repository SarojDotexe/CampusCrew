import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Flag, GraduationCap, ShieldCheck, Star } from 'lucide-react';
import { Avatar, Badge } from '../common';
import { CATEGORY_LABELS } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

/**
 * Reusable two-way ReviewCard displaying verified reviewer info, rating score,
 * quick feedback tags, expandable category breakdown, optional comment, and report action.
 */
export default function ReviewCard({ review, currentUserId, isAuthenticated = false, onReport }) {
  const [showBreakdown, setShowBreakdown] = useState(false);

  const reviewerName = review.reviewerName || review.clientName || 'Verified Member';
  const reviewerCollege = review.reviewerCollege || review.clientCollege || '';
  const reviewerAvatar = review.reviewerAvatar || '';
  const score = Number(review.overallRating ?? review.rating ?? 0);
  const roundedStars = Math.round(score);
  const stars = Array.from({ length: 5 }, (_, idx) => idx < roundedStars);

  const hasCategories =
    review.categoryRatings && Object.keys(review.categoryRatings).length > 0;
  const canReport =
    isAuthenticated && onReport && String(review.reviewerId || '') !== String(currentUserId || '');

  const roleLabel =
    review.reviewerRole === 'freelancer' ? 'Verified Freelancer' : 'Verified Client';

  return (
    <article className="rounded-xl border border-navy-200/80 dark:border-night-border bg-white dark:bg-night-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={reviewerAvatar} name={reviewerName} size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-navy-900 dark:text-night-text">
                {reviewerName}
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                {roleLabel}
              </span>
            </div>
            {reviewerCollege && (
              <p className="flex items-center gap-1 truncate text-xs text-navy-500 dark:text-night-muted">
                <GraduationCap className="h-3 w-3 shrink-0" />
                <span className="truncate">{reviewerCollege}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5" aria-label={`Rated ${score} out of 5`}>
            {stars.map((filled, idx) => (
              <Star
                key={idx}
                className={`h-4 w-4 ${
                  filled ? 'fill-amber-500 text-amber-500' : 'text-navy-200 dark:text-slate-600'
                }`}
              />
            ))}
          </div>
          <span className="text-xs font-bold text-navy-900 dark:text-night-text">
            {score.toFixed(1)}
          </span>
          <span className="text-xs text-navy-400 dark:text-slate-400">
            {formatDate(review.publishedAt || review.createdAt)}
          </span>
        </div>
      </div>

      {review.taskTitle && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="default" size="sm" className="max-w-full truncate">
            Project: {review.taskTitle}
          </Badge>
          {review.taskCategory && (
            <Badge variant="info" size="sm">
              {review.taskCategory}
            </Badge>
          )}
        </div>
      )}

      {review.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {review.tags.map((tag) => (
            <Badge key={tag} variant="primary" size="sm">
              {tag}
            </Badge>
          ))}
        </div>
      )}

      {review.comment ? (
        <p className="text-sm text-navy-700 dark:text-slate-300 leading-relaxed">{review.comment}</p>
      ) : (
        <p className="text-xs italic text-navy-400 dark:text-night-muted">
          Rated without written feedback.
        </p>
      )}

      {(hasCategories || canReport) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-100 pt-2.5 dark:border-night-border">
          {hasCategories ? (
            <button
              type="button"
              onClick={() => setShowBreakdown((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
            >
              <span>Category Breakdown</span>
              {showBreakdown ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <span />
          )}

          {canReport && (
            <button
              type="button"
              onClick={() => onReport(review)}
              className="inline-flex items-center gap-1 text-xs font-medium text-navy-400 hover:text-rose-600 dark:text-night-muted dark:hover:text-rose-400 transition-colors"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Report</span>
            </button>
          )}
        </div>
      )}

      {hasCategories && showBreakdown && (
        <div className="grid grid-cols-1 gap-2 rounded-lg bg-navy-50/70 p-3 text-xs sm:grid-cols-2 dark:bg-night-surface">
          {Object.entries(review.categoryRatings).map(([key, val]) => (
            <div key={key} className="flex items-center justify-between gap-2">
              <span className="text-navy-600 dark:text-night-muted">
                {CATEGORY_LABELS[key] || key}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-navy-900 dark:text-night-text">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                {val}/5
              </span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
