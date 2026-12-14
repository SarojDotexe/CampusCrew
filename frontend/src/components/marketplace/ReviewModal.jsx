import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, EyeOff, Lock, Star } from 'lucide-react';
import { Badge, Button, Modal } from '../common';
import {
  CLIENT_TO_FREELANCER_CATEGORIES,
  CLIENT_TO_FREELANCER_TAGS,
  FREELANCER_TO_CLIENT_CATEGORIES,
  FREELANCER_TO_CLIENT_TAGS,
  MAX_PRIVATE_FEEDBACK_LENGTH,
  MAX_REVIEW_COMMENT_LENGTH,
  MAX_REVIEW_TAGS,
  PRIVATE_FEEDBACK_REASONS,
} from '../../utils/constants';
import { cn } from '../../utils/cn';

/**
 * Interactive two-way review modal supporting both Client -> Freelancer and Freelancer -> Client
 * ratings, deterministic overall calculation from 5 categories, max 4 quick tags, optional public comment,
 * collapsible admin-only private feedback, and pre-publish single edit support.
 */
export default function ReviewModal({
  isOpen,
  onClose,
  onSubmit,
  mode = 'client',
  counterpartName = '',
  taskTitle = '',
  counterpartReviewed = false,
  initialReview = null,
  isSubmitting = false,
  submitError = '',
}) {
  const categories =
    mode === 'freelancer' ? FREELANCER_TO_CLIENT_CATEGORIES : CLIENT_TO_FREELANCER_CATEGORIES;
  const availableTags =
    mode === 'freelancer' ? FREELANCER_TO_CLIENT_TAGS : CLIENT_TO_FREELANCER_TAGS;

  const isEditing = Boolean(initialReview);

  const [categoryRatings, setCategoryRatings] = useState({});
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState('');
  const [showPrivateSection, setShowPrivateSection] = useState(false);
  const [privateReason, setPrivateReason] = useState('');
  const [privateNote, setPrivateNote] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setLocalError('');
    if (initialReview) {
      setCategoryRatings(initialReview.categoryRatings ? { ...initialReview.categoryRatings } : {});
      setSelectedTags(Array.isArray(initialReview.tags) ? [...initialReview.tags] : []);
      setComment(initialReview.comment || '');
      setShowPrivateSection(false);
      setPrivateReason('');
      setPrivateNote('');
    } else {
      setCategoryRatings({});
      setSelectedTags([]);
      setComment('');
      setShowPrivateSection(false);
      setPrivateReason('');
      setPrivateNote('');
    }
  }, [isOpen, initialReview]);

  const ratedCount = useMemo(
    () => categories.filter((c) => Number.isInteger(categoryRatings[c.key]) && categoryRatings[c.key] >= 1).length,
    [categories, categoryRatings]
  );

  const allCategoriesRated = ratedCount === categories.length;

  const calculatedOverall = useMemo(() => {
    if (!allCategoriesRated) return null;
    const sum = categories.reduce((acc, c) => acc + Number(categoryRatings[c.key] || 0), 0);
    return Number((sum / categories.length).toFixed(1));
  }, [allCategoriesRated, categories, categoryRatings]);

  const handleSetCategoryStar = (key, starValue) => {
    setCategoryRatings((prev) => ({ ...prev, [key]: starValue }));
    if (localError) setLocalError('');
  };

  const handleToggleTag = (tag) => {
    setLocalError('');
    setSelectedTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((item) => item !== tag);
      }
      if (prev.length >= MAX_REVIEW_TAGS) {
        setLocalError(`You can choose at most ${MAX_REVIEW_TAGS} quick feedback tags.`);
        return prev;
      }
      return [...prev, tag];
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!allCategoriesRated) {
      setLocalError('Please rate all 5 categories before submitting.');
      return;
    }

    await onSubmit?.({
      categoryRatings,
      tags: selectedTags,
      comment: comment.trim(),
      privateFeedback:
        privateReason || privateNote.trim()
          ? { reason: privateReason, note: privateNote.trim() }
          : undefined,
    });
  };

  const displayError = submitError || localError;
  const targetLabel = counterpartName || (mode === 'freelancer' ? 'this client' : 'this freelancer');

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !isSubmitting && onClose?.()}
      title={isEditing ? `Edit Review for ${targetLabel}` : `Rate & Review ${targetLabel}`}
      description={taskTitle}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Double-blind Reassurance Banner */}
        <div
          className={cn(
            'flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed',
            counterpartReviewed
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
              : 'border-brand-200 bg-brand-50/80 text-brand-900 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200'
          )}
        >
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            {counterpartReviewed ? (
              <span>
                <strong>{targetLabel} already submitted their review.</strong> Submitting yours will
                unlock and publish both reviews immediately.
              </span>
            ) : (
              <span>
                <strong>Double-blind protection:</strong> Your feedback stays private until{' '}
                {targetLabel} submits their review or the 7-day window ends—never worry about
                retaliatory ratings.
              </span>
            )}
          </div>
        </div>

        {displayError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        {/* Live Overall Rating Preview */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-200/80 bg-navy-50/70 px-4 py-3 dark:border-night-border dark:bg-night-surface">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
              Calculated Overall Rating
            </p>
            <p className="text-xs text-navy-600 dark:text-night-muted">
              Auto-calculated from all 5 category ratings
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Star
              className={cn(
                'h-6 w-6',
                calculatedOverall
                  ? 'fill-amber-500 text-amber-500'
                  : 'text-navy-300 dark:text-slate-600'
              )}
            />
            <span className="text-xl font-bold text-navy-900 dark:text-night-text">
              {calculatedOverall !== null ? `${calculatedOverall.toFixed(1)} / 5` : `${ratedCount} / 5 rated`}
            </span>
          </div>
        </div>

        {/* 5 Category Star Rows */}
        <div className="space-y-3">
          {categories.map((cat) => {
            const currentVal = categoryRatings[cat.key] || 0;
            return (
              <div
                key={cat.key}
                className="flex flex-col gap-2 rounded-xl border border-navy-200/70 bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:border-night-border dark:bg-night-card"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-navy-900 dark:text-night-text">
                    {cat.label} <span className="text-rose-600 dark:text-rose-400">*</span>
                  </p>
                  <p className="text-xs text-navy-500 dark:text-night-muted">{cat.hint}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {[1, 2, 3, 4, 5].map((starValue) => (
                    <button
                      key={starValue}
                      type="button"
                      onClick={() => handleSetCategoryStar(cat.key, starValue)}
                      aria-label={`${cat.label}: ${starValue} out of 5 stars`}
                      aria-pressed={currentVal === starValue}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-500/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      <Star
                        className={cn(
                          'h-6 w-6 transition-colors',
                          starValue <= currentVal
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-navy-300 dark:text-slate-600'
                        )}
                      />
                    </button>
                  ))}
                  <span className="ml-1.5 w-8 text-right text-xs font-semibold text-navy-700 dark:text-slate-300">
                    {currentVal > 0 ? `${currentVal}/5` : '—'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick Feedback Tags (max 4) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-navy-800 dark:text-slate-200">
              Quick Feedback Tags <span className="text-xs font-normal text-navy-500 dark:text-night-muted">(Optional)</span>
            </span>
            <Badge variant={selectedTags.length >= MAX_REVIEW_TAGS ? 'primary' : 'default'} size="sm">
              {selectedTags.length} / {MAX_REVIEW_TAGS} selected
            </Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {availableTags.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleToggleTag(tag)}
                  aria-pressed={isSelected}
                  className={cn(
                    'min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    isSelected
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-navy-200 bg-navy-50 text-navy-700 hover:border-navy-300 hover:bg-navy-100 dark:border-night-border dark:bg-night-surface dark:text-slate-300 dark:hover:border-slate-500 dark:hover:bg-night-hover'
                  )}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Written Review */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="review-modal-comment"
              className="block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Written Feedback{' '}
              <span className="text-xs font-normal text-navy-500 dark:text-night-muted">(Optional)</span>
            </label>
            <span className="text-xs text-navy-400 dark:text-night-muted">
              {comment.length} / {MAX_REVIEW_COMMENT_LENGTH}
            </span>
          </div>
          <textarea
            id="review-modal-comment"
            rows={3}
            maxLength={MAX_REVIEW_COMMENT_LENGTH}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              mode === 'freelancer'
                ? 'Share what it was like working with this client (requirements, communication, handover)...'
                : 'Share helpful feedback on deliverables, timeliness, and collaboration...'
            }
            className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
          />
        </div>

        {/* Collapsible Private Feedback (Platform-only) */}
        <div className="rounded-xl border border-navy-200/80 dark:border-night-border overflow-hidden">
          <button
            type="button"
            onClick={() => setShowPrivateSection((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 bg-navy-50/70 px-3.5 py-2.5 text-left text-xs font-medium text-navy-700 hover:bg-navy-100/70 dark:bg-night-surface dark:text-slate-300 dark:hover:bg-night-hover transition-colors"
          >
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-navy-500 dark:text-night-muted" />
              Share private feedback with Prackxy team (optional, never shown publicly)
            </span>
            {showPrivateSection ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>

          {showPrivateSection && (
            <div className="space-y-3 border-t border-navy-200/80 bg-white p-3.5 dark:border-night-border dark:bg-night-card">
              <div>
                <label
                  htmlFor="private-feedback-reason"
                  className="mb-1 block text-xs font-medium text-navy-700 dark:text-slate-300"
                >
                  Topic (Optional)
                </label>
                <select
                  id="private-feedback-reason"
                  value={privateReason}
                  onChange={(e) => setPrivateReason(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-navy-300 bg-white px-3 py-2 text-xs text-navy-900 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text"
                >
                  {PRIVATE_FEEDBACK_REASONS.map((opt) => (
                    <option key={opt.value || 'empty'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="private-feedback-note"
                  className="mb-1 block text-xs font-medium text-navy-700 dark:text-slate-300"
                >
                  Private Note for Moderation / Safety Team
                </label>
                <textarea
                  id="private-feedback-note"
                  rows={2}
                  maxLength={MAX_PRIVATE_FEEDBACK_LENGTH}
                  value={privateNote}
                  onChange={(e) => setPrivateNote(e.target.value)}
                  placeholder="Optional confidential context (e.g., off-platform payment pressure or safety notes)..."
                  className="w-full rounded-lg border border-navy-300 bg-white px-3 py-2 text-xs text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => onClose?.()}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            disabled={!allCategoriesRated}
          >
            {isEditing ? 'Save Review Update' : 'Submit Review'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
