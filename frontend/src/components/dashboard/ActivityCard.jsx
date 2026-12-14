import React from 'react';
import { Clock } from 'lucide-react';
import { Badge, EmptyState } from '../common';
import { formatDate, getStatusBadgeVariant } from '../../utils/formatters';

/**
 * Displays chronological recent activity items inside Client/Freelancer dashboards.
 */
export default function ActivityCard({ title = 'Recent Activity', items = [] }) {
  return (
    <section className="card-surface p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">{title}</h2>
        <Clock className="h-4 w-4 text-navy-400 dark:text-night-muted" aria-hidden="true" />
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No recent activity yet"
          description="Your latest tasks, proposals, and milestones will appear here."
          className="border-0 bg-navy-50/50 py-8 shadow-none dark:bg-night-surface/60"
        />
      ) : (
        <ul className="divide-y divide-navy-100 dark:divide-night-border">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-navy-900 dark:text-night-text">
                  {item.title}
                </p>
                <p className="truncate text-xs text-navy-500 dark:text-night-muted">
                  {item.meta} • {formatDate(item.timestamp)}
                </p>
              </div>
              {item.badge && (
                <Badge variant={getStatusBadgeVariant(item.badge)} size="sm" className="w-fit shrink-0">
                  {item.badge}
                </Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
