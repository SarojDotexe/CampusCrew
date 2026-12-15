import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Megaphone, Wrench, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { useAuth } from '../../hooks/useAuth';
import { USER_ROLES } from '../../utils/constants';
import { cn } from '../../utils/cn';

const SEVERITY_STYLES = {
  info: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-200',
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200',
  warning:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200',
  critical:
    'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200',
};

function getSeverityIcon(severity) {
  if (severity === 'success') return CheckCircle2;
  if (severity === 'warning' || severity === 'critical') return AlertTriangle;
  if (severity === 'info') return Megaphone;
  return Info;
}

/**
 * Renders active maintenance notices and dismissible platform announcements
 * consistently across Light and Dark Mode.
 */
export default function PlatformBanner({ compact = false }) {
  const { user } = useAuth();
  const { settings, announcements, dismissedIds, dismissAnnouncement } = usePlatform();

  const visibleAnnouncements = (announcements || []).filter(
    (item) => !dismissedIds.includes(item.id)
  );
  const showMaintenance = Boolean(settings?.maintenanceMode && user?.role !== USER_ROLES.ADMIN);

  if (!showMaintenance && visibleAnnouncements.length === 0) {
    return null;
  }

  return (
    <div className={cn('space-y-2', compact ? '' : 'container-app pt-4')}>
      {showMaintenance && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200"
        >
          <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Scheduled Maintenance Mode Active</p>
            <p className="mt-0.5 text-xs sm:text-sm opacity-90">
              {settings.maintenanceMessage ||
                'CampusCrew is undergoing scheduled maintenance. Please check back shortly.'}
            </p>
          </div>
        </div>
      )}

      {visibleAnnouncements.map((item) => {
        const Icon = getSeverityIcon(item.severity);
        return (
          <div
            key={item.id}
            role="status"
            className={cn(
              'flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm',
              SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.info
            )}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold">{item.title}</p>
                <p className="mt-0.5 text-xs sm:text-sm opacity-90">{item.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissAnnouncement(item.id)}
              aria-label={`Dismiss announcement ${item.title}`}
              className="rounded-lg p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
