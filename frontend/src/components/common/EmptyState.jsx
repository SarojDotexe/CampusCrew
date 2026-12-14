import React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../../utils/cn';

/**
 * Clean EmptyState placeholder for lists, searches, and dashboards.
 */
export default function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description,
  action,
  className,
}) {
  return (
    <div
      className={cn(
        'card-surface flex flex-col items-center justify-center px-6 py-12 text-center',
        className
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-navy-100 text-navy-500 dark:bg-night-surface dark:text-night-muted">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-navy-900 dark:text-night-text">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-navy-500 dark:text-night-muted leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
