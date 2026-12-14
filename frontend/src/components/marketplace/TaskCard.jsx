import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, FileText, GraduationCap, Laptop, MapPin, MessageSquare, Star } from 'lucide-react';
import { Avatar, Badge, Button } from '../common';
import { formatCurrency, formatDate, formatDeadlineCountdown } from '../../utils/formatters';

/**
 * Reusable TaskCard for Landing Page and Explore Tasks marketplace.
 */
export default function TaskCard({ task }) {
  const {
    id,
    title,
    description,
    category,
    requiredSkills = [],
    budget,
    deadline,
    clientId,
    clientName,
    clientAvatar,
    clientProfile,
    clientCollege,
    clientRatingAvg,
    clientRatingCount,
    proposalCount = 0,
    isPhysicalRequired = false,
    pickupPreview = null,
    createdAt,
    status = 'Open',
  } = task;

  return (
    <article className="card-interactive flex flex-col justify-between p-5">
      <div className="space-y-3">
        {/* Top Meta */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="primary" size="sm">
              {category}
            </Badge>
            <Badge variant={isPhysicalRequired ? 'warning' : 'info'} size="sm">
              {isPhysicalRequired ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  Physical Task
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Laptop className="h-3 w-3" />
                  Online Task
                </span>
              )}
            </Badge>
          </div>
          <span className="text-xs font-medium text-navy-500 dark:text-night-muted">
            Posted {formatDate(createdAt)}
          </span>
        </div>

        {/* Title & Preview */}
        <div>
          <Link
            to={`/tasks/${id}`}
            className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
          >
            <h3 className="text-base sm:text-lg font-semibold text-navy-900 dark:text-night-text group-hover:text-brand-700 dark:group-hover:text-brand-300 transition-colors line-clamp-2">
              {title}
            </h3>
          </Link>
          <p className="mt-1.5 text-sm text-navy-600 dark:text-night-muted line-clamp-2 leading-relaxed">
            {description}
          </p>
        </div>

        {/* Skills */}
        {requiredSkills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {requiredSkills.slice(0, 3).map((skill) => (
              <Badge key={skill} variant="default" size="sm">
                {skill}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Budget, Deadline & Client Footer */}
      <div className="mt-5 space-y-3.5 border-t border-navy-100 dark:border-night-border pt-4">
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-navy-50/80 dark:bg-night-surface p-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
              Budget
            </p>
            <p className="mt-0.5 text-base font-bold text-navy-900 dark:text-night-text">
              {formatCurrency(budget)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
              Deadline
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-navy-800 dark:text-slate-200">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
              <span className="truncate">{formatDeadlineCountdown(deadline)}</span>
            </p>
          </div>
        </div>

        {/* Approximate Pickup Area (Public Safe) */}
        {isPhysicalRequired && pickupPreview?.locationName && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/30 rounded-lg px-2.5 py-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
            <span className="truncate">
              Pickup area: {pickupPreview.locationName}
              {pickupPreview.city ? `, ${pickupPreview.city}` : ''}
            </span>
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to={`/clients/${clientId}`}
            className="flex min-w-0 items-center gap-2.5 rounded-lg hover:opacity-85 transition-opacity"
          >
            <Avatar src={clientAvatar || clientProfile?.avatar} name={clientName} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="truncate text-xs font-semibold text-navy-900 dark:text-night-text hover:text-brand-700 dark:hover:text-brand-300">
                  {clientName}
                </p>
                {Number(clientRatingCount ?? clientProfile?.ratingCount ?? 0) > 0 ? (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/30">
                    <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                    {Number(clientRatingAvg ?? clientProfile?.ratingAvg ?? 0).toFixed(1)} (
                    {Number(clientRatingCount ?? clientProfile?.ratingCount ?? 0)})
                  </span>
                ) : (
                  <span className="shrink-0 text-[10px] font-medium text-navy-400 dark:text-night-muted">
                    New Client
                  </span>
                )}
              </div>
              {clientCollege && (
                <p className="flex items-center gap-1 truncate text-[11px] text-navy-500 dark:text-night-muted">
                  <GraduationCap className="h-3 w-3 shrink-0" />
                  <span className="truncate">{clientCollege}</span>
                </p>
              )}
            </div>
          </Link>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-navy-500 dark:text-night-muted">
              <MessageSquare className="h-3.5 w-3.5" />
              {proposalCount} {proposalCount === 1 ? 'proposal' : 'proposals'}
            </span>

            <Link to={`/tasks/${id}`}>
              <Button variant="primary" size="sm">
                View Details
              </Button>
            </Link>
          </div>
        </div>

        {status !== 'Open' && (
          <div className="flex items-center gap-1.5 text-xs text-navy-500 dark:text-night-muted">
            <FileText className="h-3.5 w-3.5" />
            <span>Status: {status}</span>
          </div>
        )}
      </div>
    </article>
  );
}
