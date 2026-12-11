import React from 'react';
import { Lock, MapPin, Phone } from 'lucide-react';

/**
 * Displays physical pickup point details for authorized participants (client owner
 * or accepted freelancer) and a privacy-safe notice for public viewers.
 */
export default function PickupPointCard({ isPhysicalRequired, pickupPoint }) {
  if (!isPhysicalRequired) return null;

  if (!pickupPoint) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs sm:text-sm text-amber-950 space-y-1">
        <p className="flex items-center gap-2 font-semibold text-amber-900">
          <Lock className="h-4 w-4 shrink-0 text-amber-700" />
          Physical Coordination Required
        </p>
        <p className="text-amber-800 leading-relaxed">
          This task requires in-person pickup or handover. The full pickup point address is kept
          private and shared only with the freelancer whose proposal is accepted.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5 text-xs sm:text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold text-amber-950">
          <MapPin className="h-4 w-4 shrink-0 text-amber-700" />
          Pickup Point Details
        </p>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-amber-900 border border-amber-200">
          <Lock className="h-3 w-3" />
          Private to Client &amp; Accepted Freelancer
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 rounded-lg border border-amber-200/70 bg-white p-3 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
            Pickup Location
          </p>
          <p className="font-semibold text-navy-900">{pickupPoint.locationName}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
            City, State &amp; PIN
          </p>
          <p className="font-medium text-navy-900">
            {pickupPoint.city}, {pickupPoint.state} &ndash; {pickupPoint.pinCode}
          </p>
        </div>
        <div className="sm:col-span-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
            Full Pickup Address
          </p>
          <p className="text-navy-800">{pickupPoint.address}</p>
        </div>
        {pickupPoint.contactPhone && (
          <div className="sm:col-span-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              Client Contact Phone
            </p>
            <a
              href={`tel:${pickupPoint.contactPhone.replace(/\s+/g, '')}`}
              className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>{pickupPoint.contactPhone}</span>
            </a>
          </div>
        )}
        {pickupPoint.instructions && (
          <div className="sm:col-span-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
              Additional Instructions
            </p>
            <p className="text-navy-700 whitespace-pre-line">{pickupPoint.instructions}</p>
          </div>
        )}
      </div>
    </div>
  );
}
