import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  IndianRupee,
  Link2,
  LocateFixed,
  Lock,
  MapPin,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { Badge, Button, Input, Select } from '../common';
import FileUpload from './FileUpload';
import { TASK_CATEGORIES } from '../../utils/constants';
import { cn } from '../../utils/cn';
import {
  parseGoogleMapsUrl,
  reverseGeocodeCoordinates,
} from '../../utils/maps';
import { parseSkillsInput, validateTaskForm } from '../../utils/validators';

const EMPTY_PICKUP_POINT = {
  locationName: '',
  address: '',
  city: '',
  state: '',
  pinCode: '',
  contactPhone: '',
  instructions: '',
  googleMapsUrl: '',
  coordinates: null,
};

/**
 * Reusable mobile-first Task Creation / Editing form supporting physical pickup details.
 */
export default function TaskForm({ onSubmit, isSubmitting = false, submitLabel = 'Submit Task' }) {
  const [values, setValues] = useState({
    title: '',
    description: '',
    category: '',
    skillsInput: '',
    budget: '',
    deadline: '',
    attachments: [],
    isPhysicalRequired: false,
    pickupPoint: { ...EMPTY_PICKUP_POINT },
  });
  const [errors, setErrors] = useState({});
  const [addressMode, setAddressMode] = useState('manual');
  const [isLocating, setIsLocating] = useState(false);
  const [mapsStatus, setMapsStatus] = useState({ type: '', text: '' });

  const parsedSkills = useMemo(() => parseSkillsInput(values.skillsInput), [values.skillsInput]);

  const handleChange = (field) => (e) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handlePhysicalToggle = (isPhysical) => {
    setValues((prev) => ({
      ...prev,
      isPhysicalRequired: isPhysical,
      pickupPoint: isPhysical ? prev.pickupPoint : { ...EMPTY_PICKUP_POINT },
    }));
    if (!isPhysical) {
      setAddressMode('manual');
      setMapsStatus({ type: '', text: '' });
    }
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith('pickupPoint.')) delete next[k];
      });
      return next;
    });
  };

  const applyDetectedAddress = async (lat, lng, fallbackPlaceName = '') => {
    const resolved = await reverseGeocodeCoordinates(lat, lng);
    setValues((prev) => {
      const current = prev.pickupPoint || {};
      return {
        ...prev,
        pickupPoint: {
          ...current,
          coordinates: { lat, lng },
          locationName:
            resolved?.locationName || fallbackPlaceName || current.locationName || '',
          address: resolved?.address || current.address || '',
          city: resolved?.city || current.city || '',
          state: resolved?.state || current.state || '',
          pinCode: resolved?.pinCode || current.pinCode || '',
        },
      };
    });
    setErrors((prev) => {
      const next = { ...prev };
      ['locationName', 'address', 'city', 'state', 'pinCode'].forEach((f) => {
        delete next[`pickupPoint.${f}`];
      });
      return next;
    });
    return resolved;
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setMapsStatus({
        type: 'error',
        text: 'Location services are unavailable in this browser. Paste a Google Maps link or enter the address manually.',
      });
      return;
    }

    setIsLocating(true);
    setMapsStatus({ type: 'info', text: 'Detecting your current location...' });

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const generatedUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

        setValues((prev) => ({
          ...prev,
          pickupPoint: {
            ...prev.pickupPoint,
            googleMapsUrl: generatedUrl,
            coordinates: { lat, lng },
          },
        }));
        setErrors((prev) => ({ ...prev, 'pickupPoint.googleMapsUrl': '' }));

        const resolved = await applyDetectedAddress(lat, lng);
        setIsLocating(false);
        setMapsStatus({
          type: 'success',
          text: resolved
            ? 'Location pinned and address fields pre-filled. Please review and add hostel/room details if needed.'
            : 'GPS coordinates pinned! Complete any remaining address fields below.',
        });
      },
      () => {
        setIsLocating(false);
        setMapsStatus({
          type: 'error',
          text: 'Could not access your GPS location. Please allow location permission, paste a Google Maps link, or enter details manually.',
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleMapsUrlChange = async (e) => {
    const rawUrl = e.target.value;
    setValues((prev) => ({
      ...prev,
      pickupPoint: {
        ...prev.pickupPoint,
        googleMapsUrl: rawUrl,
        ...(rawUrl.trim() ? {} : { coordinates: null }),
      },
    }));
    if (errors['pickupPoint.googleMapsUrl']) {
      setErrors((prev) => ({ ...prev, 'pickupPoint.googleMapsUrl': '' }));
    }

    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setMapsStatus({ type: '', text: '' });
      return;
    }

    const parsed = parseGoogleMapsUrl(trimmed);
    if (!parsed.valid) {
      setMapsStatus({ type: '', text: '' });
      return;
    }

    if (parsed.coordinates) {
      setIsLocating(true);
      setMapsStatus({ type: 'info', text: 'Reading Google Maps pin and filling address...' });
      const resolved = await applyDetectedAddress(
        parsed.coordinates.lat,
        parsed.coordinates.lng,
        parsed.placeName
      );
      setIsLocating(false);
      setMapsStatus({
        type: 'success',
        text: resolved
          ? 'Google Maps pin linked and address fields pre-filled. Review or adjust details below.'
          : 'Google Maps pin linked! Complete any missing address fields below.',
      });
    } else if (parsed.placeName) {
      setValues((prev) => ({
        ...prev,
        pickupPoint: {
          ...prev.pickupPoint,
          locationName: prev.pickupPoint.locationName || parsed.placeName,
        },
      }));
      setMapsStatus({
        type: 'success',
        text: 'Google Maps link attached! Please verify the address, city, state, and PIN code below.',
      });
    } else if (parsed.isShortLink) {
      setMapsStatus({
        type: 'success',
        text: 'Short Google Maps link attached! Please fill in the landmark, address, city, state, and PIN code below.',
      });
    }
  };

  const handleClearMapsPin = () => {
    setValues((prev) => ({
      ...prev,
      pickupPoint: {
        ...prev.pickupPoint,
        googleMapsUrl: '',
        coordinates: null,
      },
    }));
    setErrors((prev) => ({ ...prev, 'pickupPoint.googleMapsUrl': '' }));
    setMapsStatus({ type: '', text: '' });
  };

  const openGoogleMapsPickerHref = useMemo(() => {
    const q = [
      values.pickupPoint.locationName,
      values.pickupPoint.address,
      values.pickupPoint.city,
      values.pickupPoint.state,
      values.pickupPoint.pinCode,
    ]
      .map((v) => String(v || '').trim())
      .filter(Boolean)
      .join(', ');
    return q
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
      : 'https://www.google.com/maps';
  }, [values.pickupPoint]);

  const handlePickupChange = (field) => (e) => {
    const val = e.target.value;
    setValues((prev) => ({
      ...prev,
      pickupPoint: {
        ...prev.pickupPoint,
        [field]: val,
      },
    }));
    const errKey = `pickupPoint.${field}`;
    if (errors[errKey]) {
      setErrors((prev) => ({ ...prev, [errKey]: '' }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateTaskForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    onSubmit(values);
  };

  const minDate = new Date().toISOString().split('T')[0];

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Input
        label="Task Title"
        placeholder="e.g., Handwritten DBMS Practical Lab Copy or React Portfolio"
        value={values.title}
        onChange={handleChange('title')}
        error={errors.title}
        required
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Category"
          value={values.category}
          onChange={handleChange('category')}
          options={TASK_CATEGORIES}
          placeholder="Select category"
          error={errors.category}
          required
        />

        <Input
          label="Budget (₹ INR)"
          type="number"
          inputMode="numeric"
          min="100"
          placeholder="e.g., 850"
          value={values.budget}
          onChange={handleChange('budget')}
          error={errors.budget}
          leftIcon={<IndianRupee className="h-4 w-4" />}
          required
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Deadline"
          type="date"
          min={minDate}
          value={values.deadline}
          onChange={handleChange('deadline')}
          error={errors.deadline}
          leftIcon={<Calendar className="h-4 w-4" />}
          required
        />

        <div>
          <Input
            label="Required Skills"
            placeholder="e.g., React, Engineering Graphics, Lab Copies"
            value={values.skillsInput}
            onChange={handleChange('skillsInput')}
            error={errors.skillsInput}
            helperText="Separate skills with commas"
            required
          />
          {parsedSkills.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {parsedSkills.map((skill) => (
                <Badge key={skill} variant="primary" size="sm">
                  {skill}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="task-description"
          className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
        >
          Task Description <span className="text-rose-600 dark:text-rose-400">*</span>
        </label>
        <textarea
          id="task-description"
          rows={5}
          value={values.description}
          onChange={handleChange('description')}
          placeholder="Describe scope, page/sheet count, formatting expectations, and any reference materials..."
          className={cn(
            'w-full rounded-lg border bg-white px-3.5 py-2.5 text-base sm:text-sm text-navy-900 placeholder:text-navy-400',
            'transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
            'dark:bg-night-surface dark:text-night-text dark:placeholder:text-slate-500 dark:focus:border-brand-400',
            errors.description
              ? 'border-rose-500 dark:border-rose-500'
              : 'border-navy-300 dark:border-night-border'
          )}
        />
        {errors.description && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {errors.description}
          </p>
        )}
      </div>

      {/* Physical Task / Pickup Coordination Section */}
      <section className="rounded-xl border border-navy-200 bg-navy-50/50 p-4 dark:border-night-border dark:bg-night-surface/70 sm:p-5 space-y-4">
        <div className="flex items-start gap-2.5">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-600 dark:text-brand-400" />
          <div>
            <h3 className="text-sm font-semibold text-navy-900 dark:text-night-text">
              Do you need this task to be completed physically?
            </h3>
            <p className="mt-0.5 text-xs text-navy-600 dark:text-night-muted">
              Select Yes if the freelancer needs to pick up or drop off physical items (such as
              handwritten lab copies, notebooks, or drawing sheets).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label
            className={cn(
              'flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors',
              !values.isPhysicalRequired
                ? 'border-brand-600 bg-brand-50/70 font-medium text-navy-900 dark:border-brand-500 dark:bg-brand-500/15 dark:text-night-text'
                : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50 dark:border-night-border dark:bg-night-card dark:text-slate-300 dark:hover:bg-night-hover'
            )}
          >
            <input
              type="radio"
              name="isPhysicalRequired"
              checked={!values.isPhysicalRequired}
              onChange={() => handlePhysicalToggle(false)}
              className="h-4 w-4 text-brand-600 focus:ring-brand-500"
            />
            <span>No, this task can be completed online.</span>
          </label>

          <label
            className={cn(
              'flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors',
              values.isPhysicalRequired
                ? 'border-brand-600 bg-brand-50/70 font-medium text-navy-900 dark:border-brand-500 dark:bg-brand-500/15 dark:text-night-text'
                : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50 dark:border-night-border dark:bg-night-card dark:text-slate-300 dark:hover:bg-night-hover'
            )}
          >
            <input
              type="radio"
              name="isPhysicalRequired"
              checked={values.isPhysicalRequired}
              onChange={() => handlePhysicalToggle(true)}
              className="h-4 w-4 text-brand-600 focus:ring-brand-500"
            />
            <span>Yes, physical coordination is required.</span>
          </label>
        </div>

        {values.isPhysicalRequired && (
          <div className="space-y-4 border-t border-navy-200/80 pt-4 dark:border-night-border">
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
              <span>
                <strong>Privacy protected:</strong> Your pickup point details will be shared{' '}
                <strong>only</strong> with the freelancer whose proposal you accept—never publicly
                with users browsing tasks.
              </span>
            </div>

            {/* Address entry mode toggle: Manual vs Google Maps */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-navy-700 dark:text-slate-300">
                  Choose how to enter your pickup address
                </span>
                <div className="inline-flex rounded-lg border border-navy-200 bg-white p-0.5 dark:border-night-border dark:bg-night-card">
                  <button
                    type="button"
                    onClick={() => setAddressMode('manual')}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                      addressMode === 'manual'
                        ? 'bg-brand-600 text-white shadow-xs'
                        : 'text-navy-600 hover:bg-navy-50 dark:text-slate-300 dark:hover:bg-night-hover'
                    )}
                  >
                    Enter Manually
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddressMode('google_maps')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                      addressMode === 'google_maps'
                        ? 'bg-brand-600 text-white shadow-xs'
                        : 'text-navy-600 hover:bg-navy-50 dark:text-slate-300 dark:hover:bg-night-hover'
                    )}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Add via Google Maps</span>
                  </button>
                </div>
              </div>

              {addressMode === 'google_maps' && (
                <div className="rounded-xl border border-brand-200 bg-white p-3.5 dark:border-brand-500/30 dark:bg-night-card sm:p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      isLoading={isLocating}
                      leftIcon={<LocateFixed className="h-3.5 w-3.5" />}
                      onClick={handleUseCurrentLocation}
                    >
                      Use My Current Location
                    </Button>
                    <a
                      href={openGoogleMapsPickerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
                      >
                        Open Google Maps
                      </Button>
                    </a>
                  </div>

                  <Input
                    label="Google Maps Location Link"
                    type="url"
                    placeholder="Paste copied link from Google Maps (e.g., https://maps.google.com/...)"
                    value={values.pickupPoint.googleMapsUrl}
                    onChange={handleMapsUrlChange}
                    error={errors['pickupPoint.googleMapsUrl']}
                    leftIcon={<Link2 className="h-4 w-4" />}
                    helperText="In Google Maps, pick your spot → Share → Copy link, then paste it here to auto-fill your address."
                  />

                  {(values.pickupPoint.googleMapsUrl || values.pickupPoint.coordinates) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        Google Maps pin linked
                        {values.pickupPoint.coordinates?.lat != null &&
                          ` (${values.pickupPoint.coordinates.lat}, ${values.pickupPoint.coordinates.lng})`}
                        {' '}— kept private until mutual agreement
                      </span>
                      <button
                        type="button"
                        onClick={handleClearMapsPin}
                        className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-rose-700 dark:text-emerald-300 dark:hover:text-rose-400"
                      >
                        <X className="h-3.5 w-3.5" />
                        Clear
                      </button>
                    </div>
                  )}

                  {mapsStatus.text && (
                    <p
                      className={cn(
                        'text-xs',
                        mapsStatus.type === 'error'
                          ? 'font-medium text-rose-600 dark:text-rose-400'
                          : mapsStatus.type === 'success'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-navy-600 dark:text-night-muted'
                      )}
                    >
                      {mapsStatus.text}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Pickup Point / Location Name"
                placeholder="e.g., Main Campus Library Gate or Block B Canteen"
                value={values.pickupPoint.locationName}
                onChange={handlePickupChange('locationName')}
                error={errors['pickupPoint.locationName']}
                required
              />

              <Input
                label="PIN Code"
                placeholder="e.g., 700091"
                inputMode="numeric"
                maxLength={6}
                value={values.pickupPoint.pinCode}
                onChange={handlePickupChange('pinCode')}
                error={errors['pickupPoint.pinCode']}
                required
              />
            </div>

            <Input
              label="Full Pickup Address"
              placeholder="Building / Hostel / Street / Landmark"
              value={values.pickupPoint.address}
              onChange={handlePickupChange('address')}
              error={errors['pickupPoint.address']}
              required
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="City"
                placeholder="e.g., Kolkata"
                value={values.pickupPoint.city}
                onChange={handlePickupChange('city')}
                error={errors['pickupPoint.city']}
                required
              />

              <Input
                label="State"
                placeholder="e.g., West Bengal"
                value={values.pickupPoint.state}
                onChange={handlePickupChange('state')}
                error={errors['pickupPoint.state']}
                required
              />
            </div>

            <Input
              label="Client Contact Phone Number (Optional)"
              type="tel"
              inputMode="tel"
              placeholder="e.g., +91 9876543210"
              value={values.pickupPoint.contactPhone}
              onChange={handlePickupChange('contactPhone')}
              error={errors['pickupPoint.contactPhone']}
              leftIcon={<Phone className="h-4 w-4" />}
              helperText="Optional — shared only with the freelancer whose proposal is accepted"
            />

            <div>
              <label
                htmlFor="pickup-instructions"
                className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
              >
                Additional Instructions (Optional)
              </label>
              <textarea
                id="pickup-instructions"
                rows={2}
                value={values.pickupPoint.instructions}
                onChange={handlePickupChange('instructions')}
                placeholder="Preferred timings, landmark notes, or handover instructions..."
                className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-base sm:text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-slate-500 dark:focus:border-brand-400"
              />
            </div>
          </div>
        )}
      </section>

      <FileUpload
        files={values.attachments}
        onChange={(attachments) => setValues((prev) => ({ ...prev, attachments }))}
      />

      <div className="flex flex-col-reverse gap-3 border-t border-navy-100 pt-5 dark:border-night-border sm:flex-row sm:justify-end">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          leftIcon={<Send className="h-4 w-4" />}
          className="w-full sm:w-auto"
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
