import React, { useEffect, useState } from 'react';
import { AlertCircle, ShieldAlert } from 'lucide-react';
import { Button, Modal } from '../common';

/**
 * Shared confirmation modal enforcing a mandatory moderation/audit reason (>= 5 chars)
 * for sensitive Admin Panel actions.
 */
export default function AdminReasonModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm Action',
  confirmVariant = 'danger',
  isSubmitting = false,
  error = '',
  showDurationDays = false,
  children,
}) {
  const [reason, setReason] = useState('');
  const [durationDays, setDurationDays] = useState('7');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setDurationDays('7');
      setLocalError('');
    }
  }, [isOpen, title]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setLocalError('Please enter an audit reason of at least 5 characters.');
      return;
    }
    setLocalError('');
    const parsedDays =
      showDurationDays && durationDays !== '' ? Number(durationDays) : undefined;
    if (
      showDurationDays &&
      parsedDays !== undefined &&
      (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365)
    ) {
      setLocalError('Suspension duration must be between 1 and 365 days, or leave blank.');
      return;
    }
    await onConfirm?.({ reason: trimmed, durationDays: parsedDays });
  };

  const displayError = error || localError;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !isSubmitting && onClose?.()}
      title={title}
      description={description}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            This action is permanently recorded in the append-only Admin Audit Log with your
            account ID, timestamp, and reason.
          </span>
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

        {showDurationDays && (
          <div>
            <label
              htmlFor="admin-duration-days"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Suspension Duration (Days){' '}
              <span className="text-xs font-normal text-navy-500 dark:text-night-muted">
                (Leave blank for indefinite until manual reactivation)
              </span>
            </label>
            <input
              id="admin-duration-days"
              type="number"
              min="1"
              max="365"
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              placeholder="e.g. 7"
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            />
          </div>
        )}

        {children}

        <div>
          <label
            htmlFor="admin-audit-reason"
            className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
          >
            Audit Reason <span className="text-rose-600 dark:text-rose-400">*</span>
          </label>
          <textarea
            id="admin-audit-reason"
            rows={3}
            maxLength={500}
            required
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (localError) setLocalError('');
            }}
            placeholder="Explain clearly why this action is being taken..."
            className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
          />
          <p className="mt-1 text-right text-xs text-navy-400 dark:text-night-muted">
            {reason.length}/500
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant={confirmVariant} isLoading={isSubmitting}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
