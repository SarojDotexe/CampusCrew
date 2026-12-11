import React, { useMemo, useState } from 'react';
import { Calendar, IndianRupee, Lock, MapPin, Phone, Send } from 'lucide-react';
import { Badge, Button, Input, Select } from '../common';
import FileUpload from './FileUpload';
import { TASK_CATEGORIES } from '../../utils/constants';
import { cn } from '../../utils/cn';
import { parseSkillsInput, validateTaskForm } from '../../utils/validators';

const EMPTY_PICKUP_POINT = {
  locationName: '',
  address: '',
  city: '',
  state: '',
  pinCode: '',
  contactPhone: '',
  instructions: '',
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
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith('pickupPoint.')) delete next[k];
      });
      return next;
    });
  };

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
          className="mb-1.5 block text-sm font-medium text-navy-800"
        >
          Task Description <span className="text-rose-600">*</span>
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
            errors.description ? 'border-rose-500' : 'border-navy-300'
          )}
        />
        {errors.description && (
          <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.description}</p>
        )}
      </div>

      {/* Physical Task / Pickup Coordination Section */}
      <section className="rounded-xl border border-navy-200 bg-navy-50/50 p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-2.5">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
          <div>
            <h3 className="text-sm font-semibold text-navy-900">
              Do you need this task to be completed physically?
            </h3>
            <p className="mt-0.5 text-xs text-navy-600">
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
                ? 'border-brand-600 bg-brand-50/70 font-medium text-navy-900'
                : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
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
                ? 'border-brand-600 bg-brand-50/70 font-medium text-navy-900'
                : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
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
          <div className="space-y-4 border-t border-navy-200/80 pt-4">
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Privacy protected:</strong> Your pickup point details will be shared{' '}
                <strong>only</strong> with the freelancer whose proposal you accept—never publicly
                with users browsing tasks.
              </span>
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
                className="mb-1.5 block text-sm font-medium text-navy-800"
              >
                Additional Instructions (Optional)
              </label>
              <textarea
                id="pickup-instructions"
                rows={2}
                value={values.pickupPoint.instructions}
                onChange={handlePickupChange('instructions')}
                placeholder="Preferred timings, landmark notes, or handover instructions..."
                className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-base sm:text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          </div>
        )}
      </section>

      <FileUpload
        files={values.attachments}
        onChange={(attachments) => setValues((prev) => ({ ...prev, attachments }))}
      />

      <div className="flex flex-col-reverse gap-3 border-t border-navy-100 pt-5 sm:flex-row sm:justify-end">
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
