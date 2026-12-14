import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

const MAX_WIDTH_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

/**
 * Responsive accessible Modal dialog with Escape-to-close and body scroll locking.
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  className,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-navy-950/50 backdrop-blur-[1px] transition-opacity dark:bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog panel */}
      <div
        className={cn(
          'relative z-10 w-full rounded-t-2xl sm:rounded-2xl border border-navy-200 bg-white shadow-drawer dark:border-night-border dark:bg-night-card',
          'max-h-[90vh] flex flex-col overflow-hidden',
          MAX_WIDTH_CLASSES[size] || MAX_WIDTH_CLASSES.md,
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-navy-100 px-5 py-4 dark:border-night-border">
          <div className="min-w-0">
            {title && (
              <h3 id="modal-title" className="text-lg font-semibold text-navy-900 dark:text-night-text">
                {title}
              </h3>
            )}
            {description && (
              <p className="mt-0.5 text-sm text-navy-500 dark:text-night-muted">{description}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="touch-target -mr-2 -mt-1 inline-flex items-center justify-center rounded-lg text-navy-500 hover:bg-navy-100 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-night-muted dark:hover:bg-night-hover dark:hover:text-night-text"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 dark:text-slate-200">{children}</div>

        {footer && (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 border-t border-navy-100 bg-navy-50/60 px-5 py-3.5 dark:border-night-border dark:bg-night-surface/90">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
