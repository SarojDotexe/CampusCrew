import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Code2,
  FileText,
  Palette,
  Presentation,
  Video,
} from 'lucide-react';

const CATEGORY_ICONS = {
  'Programming & Development': Code2,
  'Presentations & PPT': Presentation,
  'Assignments & Documentation': FileText,
  'Graphic Design': Palette,
  'Video Editing': Video,
  'Research & Writing': BookOpen,
};

/**
 * Reusable marketplace CategoryCard linking into filtered Explore Tasks.
 */
export default function CategoryCard({ name, description, taskCountLabel }) {
  const Icon = CATEGORY_ICONS[name] || Code2;

  return (
    <Link
      to={`/explore?category=${encodeURIComponent(name)}`}
      className="card-interactive group flex flex-col justify-between p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      <div>
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:group-hover:bg-brand-600 dark:group-hover:text-white">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="text-base font-semibold text-navy-900 dark:text-night-text group-hover:text-brand-700 dark:group-hover:text-brand-300 transition-colors">
          {name}
        </h3>
        <p className="mt-1.5 text-sm text-navy-600 dark:text-night-muted leading-relaxed">{description}</p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-navy-100 dark:border-night-border pt-3 text-xs font-medium text-navy-500 dark:text-night-muted">
        <span>{taskCountLabel}</span>
        <span className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400 group-hover:translate-x-0.5 transition-transform">
          Browse <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
