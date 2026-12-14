import React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';

/**
 * Prominent mobile-friendly SearchBar with clear control and 44px touch targets.
 */
export default function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = 'Search tasks, skills, or keywords...',
  className,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    onSubmit?.(value);
  };

  return (
    <form onSubmit={handleFormSubmit} className={cn('relative w-full', className)} role="search">
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400 dark:text-night-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-h-[44px] w-full rounded-xl border border-navy-300 bg-white pl-10 pr-11 py-2.5 text-base sm:text-sm text-navy-900 placeholder:text-navy-400 shadow-sm transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-slate-500 dark:focus:border-brand-400 dark:focus:ring-brand-400/20"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-navy-400 hover:bg-navy-100 hover:text-navy-700 dark:text-night-muted dark:hover:bg-night-hover dark:hover:text-night-text"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </form>
  );
}
