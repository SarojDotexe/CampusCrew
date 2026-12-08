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
    brand: 'bg-brand-50 text-brand-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    navy: 'bg-navy-100 text-navy-700',
  };

  return (
    <div className={cn('card-surface p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-navy-500">{label}</p>
          <p className="font-display text-2xl font-bold text-navy-900 sm:text-3xl">{value}</p>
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
      {sublabel && <p className="mt-2.5 text-xs text-navy-500">{sublabel}</p>}
    </div>
  );
}
