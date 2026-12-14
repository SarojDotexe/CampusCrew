import React from 'react';
import { ExternalLink, Lock, MapPin, Navigation, Phone } from 'lucide-react';
import { Button } from '../common';
import {
  buildApproximateLocationQuery,
  buildApproximateMapsUrl,
  buildDirectionsUrl,
  buildExactMapsSearchUrl,
} from '../../utils/maps';

/**
 * Displays approximate pickup locality + Google Maps link before mutual confirmation,
 * and full private address, contact phone, and exact Google Maps directions after confirmation.
 */
export default function PickupPointCard({ isPhysicalRequired, pickupPreview, pickupPoint }) {
  if (!isPhysicalRequired) return null;

  if (!pickupPoint) {
    const approxLabel = buildApproximateLocationQuery(pickupPreview);
    const approxMapUrl = buildApproximateMapsUrl(pickupPreview);

    return (
      <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-950 dark:text-amber-100 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
            <MapPin className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            Approximate Pickup Location
          </p>
          <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-night-card px-2.5 py-0.5 text-[11px] font-medium text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-500/30">
            <Lock className="h-3 w-3" />
            Full address &amp; phone hidden until mutual confirmation
          </span>
        </div>

        {pickupPreview && approxLabel ? (
          <div className="grid grid-cols-1 gap-2 rounded-lg border border-amber-200/70 dark:border-amber-500/25 bg-white dark:bg-night-card p-3 sm:grid-cols-2">
            {pickupPreview.locationName && (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  Pickup Landmark / Area
                </p>
                <p className="font-semibold text-navy-900 dark:text-night-text">{pickupPreview.locationName}</p>
              </div>
            )}
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                City, State &amp; PIN
              </p>
              <p className="font-medium text-navy-900 dark:text-night-text">
                {[pickupPreview.city, pickupPreview.state].filter(Boolean).join(', ')}
                {pickupPreview.pinCode ? ` – ${pickupPreview.pinCode}` : ''}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-amber-800 dark:text-amber-200 leading-relaxed">
            This task requires physical coordination. Exact pickup address and contact phone are
            revealed only after mutual agreement.
          </p>
        )}

        {approxMapUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-amber-800 dark:text-amber-200/90">
              Use the approximate area to estimate travel distance before quoting.
            </p>
            <a href={approxMapUrl} target="_blank" rel="noopener noreferrer">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
              >
                View Approximate Location
              </Button>
            </a>
          </div>
        )}
      </div>
    );
  }

  const exactMapUrl = buildExactMapsSearchUrl(pickupPoint);
  const directionsUrl = buildDirectionsUrl(pickupPoint);

  return (
    <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-4 space-y-3 text-xs sm:text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold text-amber-950 dark:text-amber-200">
          <MapPin className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
          Confirmed Pickup Point Details
        </p>
        <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-night-card px-2.5 py-0.5 text-[11px] font-medium text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-500/30">
          <Lock className="h-3 w-3" />
          Private to Client &amp; Confirmed Freelancer
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 rounded-lg border border-amber-200/70 dark:border-amber-500/25 bg-white dark:bg-night-card p-3 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
            Pickup Location
          </p>
          <p className="font-semibold text-navy-900 dark:text-night-text">{pickupPoint.locationName}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
            City, State &amp; PIN
          </p>
          <p className="font-medium text-navy-900 dark:text-night-text">
            {pickupPoint.city}, {pickupPoint.state} &ndash; {pickupPoint.pinCode}
          </p>
        </div>
        <div className="sm:col-span-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
            Full Pickup Address
          </p>
          <p className="text-navy-800 dark:text-slate-200">{pickupPoint.address}</p>
        </div>
        {pickupPoint.contactPhone && (
          <div className="sm:col-span-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
              Client Contact Phone
            </p>
            <a
              href={`tel:${pickupPoint.contactPhone.replace(/\s+/g, '')}`}
              className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-brand-700 dark:text-brand-400 hover:underline"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>{pickupPoint.contactPhone}</span>
            </a>
          </div>
        )}
        {pickupPoint.instructions && (
          <div className="sm:col-span-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
              Additional Instructions
            </p>
            <p className="text-navy-700 dark:text-slate-300 whitespace-pre-line">{pickupPoint.instructions}</p>
          </div>
        )}
      </div>

      {(exactMapUrl || directionsUrl) && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {directionsUrl && (
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Navigation className="h-3.5 w-3.5" />}
              >
                Get Directions
              </Button>
            </a>
          )}
          {exactMapUrl && (
            <a href={exactMapUrl} target="_blank" rel="noopener noreferrer">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
              >
                Open in Google Maps
              </Button>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
