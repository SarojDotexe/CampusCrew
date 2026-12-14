import React from 'react';
import { GraduationCap, Star } from 'lucide-react';
import { Avatar, Badge } from '../common';
import { formatDate } from '../../utils/formatters';

/**
 * Reusable client ReviewCard rendered on FreelancerProfilePage.
 */
export default function ReviewCard({ review }) {
  const stars = Array.from({ length: 5 }, (_, idx) => idx < Number(review.rating));

  return (
    <article className="rounded-xl border border-navy-200/80 dark:border-night-border bg-white dark:bg-night-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={review.clientName} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-navy-900 dark:text-night-text">{review.clientName}</p>
            {review.clientCollege && (
              <p className="flex items-center gap-1 truncate text-xs text-navy-500 dark:text-night-muted">
                <GraduationCap className="h-3 w-3 shrink-0" />
                <span className="truncate">{review.clientCollege}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5" aria-label={`Rated ${review.rating} out of 5`}>
            {stars.map((filled, idx) => (
              <Star
                key={idx}
                className={`h-4 w-4 ${
                  filled ? 'fill-amber-500 text-amber-500' : 'text-navy-200 dark:text-slate-600'
                }`}
              />
            ))}
          </div>
          <span className="text-xs text-navy-400 dark:text-slate-400">{formatDate(review.createdAt)}</span>
        </div>
      </div>

      {review.taskTitle && (
        <Badge variant="default" size="sm" className="max-w-full truncate">
          Project: {review.taskTitle}
        </Badge>
      )}

      <p className="text-sm text-navy-700 dark:text-slate-300 leading-relaxed">{review.comment}</p>
    </article>
  );
}
