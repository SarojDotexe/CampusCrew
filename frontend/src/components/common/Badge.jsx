import React from 'react';
import { cn } from '../../utils/cn';

const BADGE_VARIANTS = {
  default: 'bg-navy-100 text-navy-700 border-navy-200',
  primary: 'bg-brand-50 text-brand-700 border-brand-200',
  navy: 'bg-navy-900 text-white border-navy-900',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
};

const DOT_COLORS = {
  default: 'bg-navy-500',
  primary: 'bg-brand-600',
  navy: 'bg-white',
  success: 'bg-emerald-600',
  warning: 'bg-amber-600',
  danger: 'bg-rose-600',
  info: 'bg-sky-600',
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
