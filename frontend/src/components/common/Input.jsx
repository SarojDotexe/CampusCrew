import React, { useId } from 'react';
import { cn } from '../../utils/cn';

/**
 * Mobile-first form Input component.
 * Uses text-base on small viewports to prevent iOS Safari focus zoom, and 44px+ height.
 */
export default function Input({
  label,
  error,
  helperText,
  leftIcon,
  rightElement,
  id,
  className,
  inputClassName,
  required = false,
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-navy-800"
        >
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3.5 flex items-center text-navy-400">
            {leftIcon}
          </span>
        )}

        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined
          }
          className={cn(
            'min-h-[44px] w-full rounded-lg border bg-white px-3.5 py-2.5 text-base sm:text-sm text-navy-900',
            'placeholder:text-navy-400 transition-colors duration-150',
            'focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
            'disabled:cursor-not-allowed disabled:bg-navy-100 disabled:text-navy-500',
            error
              ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20'
              : 'border-navy-300',
            leftIcon && 'pl-10',
            rightElement && 'pr-11',
            inputClassName
          )}
          {...props}
        />

        {rightElement && (
          <div className="absolute right-1.5 flex items-center">{rightElement}</div>
        )}
      </div>

      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}

      {!error && helperText && (
        <p id={`${inputId}-helper`} className="mt-1.5 text-xs text-navy-500">
          {helperText}
        </p>
      )}
    </div>
  );
}
