import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { THEME_MODES } from '../../utils/constants';
import { cn } from '../../utils/cn';

/**
 * Accessible Light/Dark theme toggle supporting a compact header icon button
 * or a clear segmented two-option control (Light Mode with Sun / Dark Mode with Moon).
 */
export default function ThemeToggle({ variant = 'icon', className }) {
  const { isDark, setTheme, toggleTheme } = useTheme();

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Theme appearance"
        className={cn(
          'inline-flex rounded-xl border border-navy-200 bg-navy-100/80 p-1 dark:border-night-border dark:bg-night-surface',
          className
        )}
      >
        <button
          type="button"
          onClick={() => setTheme(THEME_MODES.LIGHT)}
          aria-pressed={!isDark}
          className={cn(
            'inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors',
            !isDark
              ? 'bg-white text-navy-900 shadow-sm dark:bg-night-card dark:text-night-text'
              : 'text-navy-600 hover:text-navy-900 dark:text-night-muted dark:hover:text-night-text'
          )}
        >
          <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <span>Light</span>
        </button>

        <button
          type="button"
          onClick={() => setTheme(THEME_MODES.DARK)}
          aria-pressed={isDark}
          className={cn(
            'inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors',
            isDark
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-navy-600 hover:text-navy-900 dark:text-night-muted dark:hover:text-night-text'
          )}
        >
          <Moon className="h-4 w-4" aria-hidden="true" />
          <span>Dark</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={cn(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-700',
        'hover:bg-navy-50 active:bg-navy-100 transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        'dark:border-night-border dark:bg-night-card dark:text-amber-300 dark:hover:bg-night-hover',
        className
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
