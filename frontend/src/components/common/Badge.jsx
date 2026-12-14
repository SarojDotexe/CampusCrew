import React from 'react';
import { cn } from '../../utils/cn';

const BADGE_VARIANTS = {
  default:
    'bg-navy-100 text-navy-700 border-navy-200 dark:bg-slate-800 dark:text-slate-300 dark:border-night-border',
  primary:
    'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
  navy: 'bg-navy-900 text-white border-navy-900 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600',
  success:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  warning:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  danger:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  info: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
};

const DOT_COLORS = {
  default: 'bg-navy-500 dark:bg-slate-400',
  primary: 'bg-brand-600 dark:bg-brand-400',
  navy: 'bg-white',
  success: 'bg-emerald-600 dark:bg-emerald-400',
  warning: 'bg-amber-600 dark:bg-amber-400',
  danger: 'bg-rose-600 dark:bg-rose-400',
  info: 'bg-sky-600 dark:bg-sky-400',
};

const SIZE_CLASSES = {
  sm: 'px-2.5 py-0.5 text-xs',
  md: 'px-3 py-1 text-xs sm:text-sm',
};

/**
 * Status & category Badge component.
 */
export default function Badge({
  children,
  variant = 'default',
  size = 'sm',
  dot = false,
  className,
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium leading-tight whitespace-nowrap',
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.default,
        SIZE_CLASSES[size] || SIZE_CLASSES.sm,
        className
      )}
    >
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full', DOT_COLORS[variant] || DOT_COLORS.default)}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
