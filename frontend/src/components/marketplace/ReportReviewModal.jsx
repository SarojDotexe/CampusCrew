import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Flag } from 'lucide-react';
import { Button, Modal } from '../common';
import { REVIEW_REPORT_REASONS } from '../../utils/constants';

/**
 * Modal allowing authenticated users to report inappropriate published reviews once.
 */
export default function ReportReviewModal({
  isOpen,
  onClose,
  onSubmit,
  review,
  isSubmitting = false,
  error = '',
  successMessage = '',
}) {
  const [reason, setReason] = useState(REVIEW_REPORT_REASONS[0].value);
  const [details, setDetails] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReason(REVIEW_REPORT_REASONS[0].value);
      setDetails('');
    }
  }, [isOpen, review?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSubmit?.({ reason, details: details.trim() });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !isSubmitting && onClose?.()}
      title="Report Inappropriate Review"
      description={review?.taskTitle ? `Project: ${review.taskTitle}` : undefined}
    >
      {successMessage ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{successMessage}</span>
          </div>
          <div className="flex justify-end">
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="report-reason"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Reason for Reporting <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            >
              {REVIEW_REPORT_REASONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-details"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Additional Context{' '}
              <span className="text-xs font-normal text-navy-500 dark:text-night-muted">(Optional)</span>
            </label>
            <textarea
              id="report-details"
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Briefly explain why this review violates Prackxy community guidelines..."
              className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={isSubmitting}
              leftIcon={<Flag className="h-4 w-4" />}
            >
              Submit Report
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
