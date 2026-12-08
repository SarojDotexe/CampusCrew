import React, { useId } from 'react';
import { cn } from '../../utils/cn';

/**
 * Accessible, mobile-friendly native Select dropdown with 44px+ tap area.
 * Uses the native select indicator consistently across mobile and desktop browsers.
 */
export default function Select({
  label,
  options = [],
  placeholder = 'Select an option',
  error,
  helperText,
  id,
  className,
  required = false,
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="mb-1.5 block text-sm font-medium text-navy-800"
        >
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
      )}

      <select
        id={selectId}
        aria-invalid={Boolean(error)}
        className={cn(
          'min-h-[44px] w-full rounded-lg border bg-white px-3.5 py-2.5 text-base sm:text-sm text-navy-900',
          'transition-colors duration-150 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
          'disabled:cursor-not-allowed disabled:bg-navy-100 disabled:text-navy-500',
          error ? 'border-rose-500' : 'border-navy-300'
        )}
        {...props}
      >
        {placeholder && (
          <option value="" disabled={required}>
            {placeholder}
          </option>
        )}
        {options.map((opt) => {
          const optionValue = typeof opt === 'string' ? opt : opt.value;
          const optionLabel = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          );
        })}
      </select>

      {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
      {!error && helperText && <p className="mt-1.5 text-xs text-navy-500">{helperText}</p>}
    </div>
  );
}
