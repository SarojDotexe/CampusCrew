import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

/**
 * Inline or centered loading indicator.
 */
export default function Loader({ label = 'Loading...', fullScreen = false, className }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-navy-600 dark:text-night-muted',
        fullScreen ? 'min-h-[60vh] w-full' : 'py-8',
        className
      )}
    >
      <Loader2 className="h-7 w-7 animate-spin text-brand-600 dark:text-brand-400" aria-hidden="true" />
      {label && <span className="text-sm font-medium text-navy-600 dark:text-night-muted">{label}</span>}
    </div>
  );
}
