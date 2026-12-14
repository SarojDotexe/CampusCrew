import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

const VARIANT_CLASSES = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 shadow-sm focus-visible:ring-brand-500 dark:bg-brand-500 dark:hover:bg-brand-600 dark:active:bg-brand-700',
  navy:
    'bg-navy-900 text-white hover:bg-navy-800 active:bg-navy-950 shadow-sm focus-visible:ring-navy-700 dark:bg-slate-100 dark:text-navy-900 dark:hover:bg-white dark:active:bg-slate-200 dark:focus-visible:ring-slate-300',
  secondary:
    'bg-navy-100 text-navy-900 hover:bg-navy-200 active:bg-navy-300 focus-visible:ring-navy-400 dark:border dark:border-night-border dark:bg-night-surface dark:text-night-text dark:hover:bg-night-hover',
  outline:
    'border border-navy-300 bg-white text-navy-800 hover:bg-navy-50 active:bg-navy-100 focus-visible:ring-brand-500 dark:border-night-border dark:bg-night-card dark:text-night-text dark:hover:bg-night-hover dark:active:bg-night-surface',
  ghost:
    'bg-transparent text-navy-700 hover:bg-navy-100 active:bg-navy-200 focus-visible:ring-navy-400 dark:text-slate-300 dark:hover:bg-night-card dark:hover:text-night-text dark:active:bg-night-surface',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 shadow-sm focus-visible:ring-rose-500',
};

const SIZE_CLASSES = {
  sm: 'min-h-[40px] px-3.5 py-2 text-sm rounded-lg gap-1.5',
  md: 'min-h-[44px] px-4 py-2.5 text-sm rounded-lg gap-2',
  lg: 'min-h-[48px] px-6 py-3 text-base rounded-xl gap-2.5',
};

/**
 * Reusable Button component with mobile-friendly touch targets (min 44px for md/lg).
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  fullWidth = false,
  isLoading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  className,
  ...props
}) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-night-bg',
        'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
}
