import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Star } from 'lucide-react';
import { Badge, Button } from '../common';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { USER_ROLES } from '../../utils/constants';
import { cn } from '../../utils/cn';

/**
 * Shared dashboard reminder banner alerting clients and freelancers when completed projects
 * await their review inside the 7-day double-blind window.
 */
export default function PendingReviewsBanner() {
  const { user } = useAuth();
  const { pendingReviews, pendingReviewsCount } = useRealtime();

  if (!pendingReviewsCount || pendingReviews.length === 0) return null;

  const isFreelancer = user?.role === USER_ROLES.FREELANCER;
  const primary = pendingReviews[0];
  const hasUrgent = pendingReviews.some((item) => item.isUrgent);

  const actionHref = isFreelancer
    ? `/freelancer/projects?tab=completed&reviewOrderId=${primary.orderId}`
    : `/client/tasks?reviewOrderId=${primary.orderId}`;

  const hours = primary.hoursRemaining;
  const timeText =
    hours == null
      ? ''
      : hours <= 24
        ? `${hours}h left`
        : `${Math.ceil(hours / 24)} days left`;

  return (
    <section
      role="status"
      className={cn(
        'flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between',
        hasUrgent
          ? 'border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100'
          : 'border-brand-200 bg-brand-50/80 text-navy-900 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-night-text'
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
          <Star className="h-5 w-5 fill-amber-500 text-amber-500" />
        </div>
        <div className="space-y-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">
              {pendingReviewsCount === 1
                ? primary.counterpartReviewed
                  ? `${primary.counterpartName} left you a review!`
                  : `Rate & review ${primary.counterpartName}`
                : `${pendingReviewsCount} completed projects awaiting your review`}
            </p>
            {timeText && (
              <Badge variant={primary.isUrgent ? 'warning' : 'primary'} size="sm">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {timeText}
                </span>
              </Badge>
            )}
          </div>
          <p className="text-xs text-navy-600 dark:text-slate-300">
            Project: <strong>{primary.taskTitle}</strong> &bull;{' '}
            {primary.counterpartReviewed
              ? 'Submit yours to unlock both reviews immediately.'
              : 'Your ratings stay private until both submit or the 7-day window ends.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Link to={actionHref}>
          <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
            {pendingReviewsCount === 1 ? 'Leave Review' : `Review Now (${pendingReviewsCount})`}
          </Button>
        </Link>
      </div>
    </section>
  );
}
