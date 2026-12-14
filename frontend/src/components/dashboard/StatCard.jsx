import React from 'react';
import { cn } from '../../utils/cn';

/**
 * Responsive dashboard metric card.
 */
export default function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'brand',
  className,
}) {
  const toneClasses = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    navy: 'bg-navy-100 text-navy-700 dark:bg-slate-700/70 dark:text-slate-200',
  };

  return (
    <div className={cn('card-surface p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
            {label}
          </p>
          <p className="font-display text-2xl font-bold text-navy-900 dark:text-night-text sm:text-3xl">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              toneClasses[tone] || toneClasses.brand
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
      {sublabel && <p className="mt-2.5 text-xs text-navy-500 dark:text-night-muted">{sublabel}</p>}
    </div>
  );
}
