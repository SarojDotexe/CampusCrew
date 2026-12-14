import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Star } from 'lucide-react';
import { Badge, EmptyState } from '../common';
import { CATEGORY_LABELS } from '../../utils/constants';
import { reviewService } from '../../services/reviewService';
import { cn } from '../../utils/cn';
import ReportReviewModal from './ReportReviewModal';
import ReviewCard from './ReviewCard';

const STAR_BUCKETS = [5, 4, 3, 2, 1];

/**
 * Shared public rating summary (average, star distribution bars, category averages, top tags)
 * + filterable reviews list for both Client and Freelancer public profile pages.
 */
export default function ProfileReviewsSection({
  profile,
  reviews = [],
  ratingStats = null,
  isAuthenticated = false,
  currentUserId = null,
}) {
  const [starFilter, setStarFilter] = useState('all');
  const [reportingReview, setReportingReview] = useState(null);
  const [reportError, setReportError] = useState('');
  const [reportSuccess, setReportSuccess] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const avg = Number(ratingStats?.average ?? profile?.ratingAvg ?? 0);
  const totalReviews = Number(ratingStats?.count ?? profile?.ratingCount ?? reviews.length ?? 0);
  const completedProjects = Number(profile?.completedProjects ?? profile?.completedJobs ?? 0);
  const distribution = ratingStats?.distribution || profile?.ratingDistribution || {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };
  const categoryAverages = ratingStats?.categoryAverages || profile?.categoryAverages || {};
  const categoryEntries = Object.entries(categoryAverages).filter(
    ([, val]) => typeof val === 'number' && val > 0
  );
  const topTags = ratingStats?.topTags || [];

  const filteredReviews = useMemo(() => {
    if (starFilter === 'all') return reviews;
    if (starFilter === 'written') {
      return reviews.filter((r) => Boolean(r.comment && r.comment.trim().length > 0));
    }
    const target = Number(starFilter);
    return reviews.filter((r) => Math.round(Number(r.overallRating ?? r.rating ?? 0)) === target);
  }, [reviews, starFilter]);

  const handleSubmitReport = async (payload) => {
    if (!reportingReview) return;
    setIsSubmittingReport(true);
    setReportError('');
    try {
      await reviewService.reportReview(reportingReview.id, payload);
      setReportSuccess('Report submitted. Thank you for helping keep Prackxy safe and trustworthy.');
    } catch (err) {
      setReportError(err.message || 'Unable to submit report.');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const sectionHeading =
    profile?.role === 'client' ? `Freelancer Reviews (${totalReviews})` : `Client Reviews (${totalReviews})`;

  return (
    <section className="card-surface p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">
            {sectionHeading}
          </h2>
          {completedProjects > 0 && (
            <Badge variant="success" size="sm">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {completedProjects} Verified {completedProjects === 1 ? 'Project' : 'Projects'}
              </span>
            </Badge>
          )}
        </div>
        <Award className="h-4 w-4 text-amber-500" />
      </div>

      {totalReviews > 0 && (
        <div className="grid grid-cols-1 gap-5 rounded-xl border border-navy-200/80 bg-navy-50/60 p-4 md:grid-cols-12 dark:border-night-border dark:bg-night-surface">
          {/* Headline Score */}
          <div className="flex flex-col justify-center items-start md:items-center md:text-center md:col-span-4 md:border-r md:border-navy-200/80 dark:md:border-night-border md:pr-4">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-navy-900 dark:text-night-text">
                {avg.toFixed(1)}
              </span>
              <span className="text-sm font-medium text-navy-500 dark:text-night-muted">/ 5</span>
            </div>
            <div className="mt-1 flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={cn(
                    'h-4 w-4',
                    s <= Math.round(avg)
                      ? 'fill-amber-500 text-amber-500'
                      : 'text-navy-200 dark:text-slate-600'
                  )}
                />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-navy-600 dark:text-night-muted">
              Based on {totalReviews} verified {totalReviews === 1 ? 'review' : 'reviews'}
            </p>
          </div>

          {/* 5-star to 1-star Distribution Bars */}
          <div className="space-y-1.5 md:col-span-8">
            {STAR_BUCKETS.map((star) => {
              const bucketCount = Number(distribution[star] ?? distribution[String(star)] ?? 0);
              const pct = totalReviews > 0 ? Math.round((bucketCount / totalReviews) * 100) : 0;
              return (
                <div key={star} className="flex items-center gap-2.5 text-xs">
                  <span className="w-8 shrink-0 font-medium text-navy-700 dark:text-slate-300">
                    {star} ★
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-navy-200/70 dark:bg-night-card">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right text-navy-500 dark:text-night-muted">
                    {bucketCount}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Category Breakdown Averages */}
          {categoryEntries.length > 0 && (
            <div className="md:col-span-12 border-t border-navy-200/80 pt-3.5 dark:border-night-border">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                Category Breakdown
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {categoryEntries.map(([key, val]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-navy-200/70 bg-white px-3 py-2 text-xs dark:border-night-border dark:bg-night-card"
                  >
                    <span className="truncate text-navy-600 dark:text-slate-300">
                      {CATEGORY_LABELS[key] || key}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-bold text-navy-900 dark:text-night-text">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {Number(val).toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top Quick Tags */}
          {topTags.length > 0 && (
            <div className="md:col-span-12 flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs font-medium text-navy-500 dark:text-night-muted mr-1">
                Highlights:
              </span>
              {topTags.map((item) => (
                <Badge key={item.tag} variant="primary" size="sm">
                  {item.tag} ({item.count})
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Review Filter Pills */}
      {reviews.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All (${reviews.length})` },
            { id: '5', label: '5 ★' },
            { id: '4', label: '4 ★' },
            { id: '3', label: '3 ★' },
            { id: 'written', label: 'With Comments' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStarFilter(f.id)}
              className={cn(
                'min-h-[34px] rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                starFilter === f.id
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-navy-200 bg-navy-50 text-navy-700 hover:bg-navy-100 dark:border-night-border dark:bg-night-surface dark:text-slate-300 dark:hover:bg-night-hover'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Review Cards */}
      {reviews.length === 0 ? (
        <EmptyState
          title="No published reviews yet"
          description="Verified reviews appear here once both participants review a completed project or after the 7-day window."
          className="border-0 bg-navy-50/60 dark:bg-night-surface py-8 shadow-none"
        />
      ) : filteredReviews.length === 0 ? (
        <EmptyState
          title="No reviews match this filter"
          description="Try choosing another star filter to see all verified reviews."
          className="border-0 bg-navy-50/60 dark:bg-night-surface py-6 shadow-none"
        />
      ) : (
        <div className="space-y-3">
          {filteredReviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              isAuthenticated={isAuthenticated}
              currentUserId={currentUserId}
              onReport={(rev) => {
                setReportingReview(rev);
                setReportError('');
                setReportSuccess('');
              }}
            />
          ))}
        </div>
      )}

      <ReportReviewModal
        isOpen={Boolean(reportingReview)}
        onClose={() => !isSubmittingReport && setReportingReview(null)}
        onSubmit={handleSubmitReport}
        review={reportingReview}
        isSubmitting={isSubmittingReport}
        error={reportError}
        successMessage={reportSuccess}
      />
    </section>
  );
}
