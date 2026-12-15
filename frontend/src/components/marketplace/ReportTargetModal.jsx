import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button, Modal } from '../common';
import { reportService } from '../../services/reportService';
import { REPORT_CATEGORIES } from '../../utils/constants';

/**
 * Reusable modal allowing authenticated users to report a task, user, order, or message.
 */
export default function ReportTargetModal({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetLabel = '',
}) {
  const [category, setCategory] = useState(REPORT_CATEGORIES[0].value);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCategory(REPORT_CATEGORIES[0].value);
      setReason('');
      setDetails('');
      setError('');
      setSuccessMessage('');
    }
  }, [isOpen, targetType, targetId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 5) {
      setError('Please describe the issue (at least 5 characters).');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      await reportService.createReport({
        targetType,
        targetId,
        category,
        reason: trimmedReason,
        details: details.trim(),
      });
      setSuccessMessage(
        'Your report has been submitted to the CampusCrew safety team for investigation.'
      );
    } catch (err) {
      setError(err.message || 'Unable to submit report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !isSubmitting && onClose?.()}
      title={`Report ${targetType === 'task' ? 'Task' : targetType === 'user' ? 'User' : 'Content'}`}
      description={targetLabel || undefined}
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
              htmlFor="report-target-category"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Issue Category <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <select
              id="report-target-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            >
              {REPORT_CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-target-reason"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Summary of Issue <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <input
              id="report-target-reason"
              type="text"
              required
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Brief reason for your report..."
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
            />
          </div>

          <div>
            <label
              htmlFor="report-target-details"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Additional Details{' '}
              <span className="text-xs font-normal text-navy-500 dark:text-night-muted">
                (Optional)
              </span>
            </label>
            <textarea
              id="report-target-details"
              rows={3}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide helpful context for moderators..."
              className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" isLoading={isSubmitting}>
              Submit Report
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
