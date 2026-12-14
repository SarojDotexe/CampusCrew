import React, { useState } from 'react';
import { Clock, IndianRupee, Send } from 'lucide-react';
import { Button, Input } from '../common';
import { cn } from '../../utils/cn';
import { formatCurrency } from '../../utils/formatters';
import { validateProposalForm } from '../../utils/validators';

/**
 * Mobile-first Proposal Submission form for Freelancers.
 */
export default function ProposalForm({
  taskBudget,
  onSubmit,
  onCancel,
  isSubmitting = false,
}) {
  const [values, setValues] = useState({
    proposedPrice: taskBudget ? String(taskBudget) : '',
    deliveryDays: '3',
    coverMessage: '',
  });
  const [errors, setErrors] = useState({});

  const handleChange = (field) => (e) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateProposalForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    onSubmit({
      proposedPrice: Number(values.proposedPrice),
      deliveryDays: Number(values.deliveryDays),
      coverMessage: values.coverMessage,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Proposed Price (₹ INR)"
          type="number"
          inputMode="numeric"
          min="100"
          placeholder="e.g., 1200"
          value={values.proposedPrice}
          onChange={handleChange('proposedPrice')}
          error={errors.proposedPrice}
          helperText={taskBudget ? `Client budget: ${formatCurrency(taskBudget)}` : undefined}
          leftIcon={<IndianRupee className="h-4 w-4" />}
          required
        />

        <Input
          label="Estimated Delivery Time (Days)"
          type="number"
          inputMode="numeric"
          min="1"
          max="90"
          placeholder="e.g., 3"
          value={values.deliveryDays}
          onChange={handleChange('deliveryDays')}
          error={errors.deliveryDays}
          leftIcon={<Clock className="h-4 w-4" />}
          required
        />
      </div>

      <div>
        <label
          htmlFor="proposal-cover-message"
          className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
        >
          Cover Message <span className="text-rose-600 dark:text-rose-400">*</span>
        </label>
        <textarea
          id="proposal-cover-message"
          rows={4}
          value={values.coverMessage}
          onChange={handleChange('coverMessage')}
          placeholder="Explain your relevant coursework/project experience, how you'll approach this task, and when you can share progress..."
          className={cn(
            'w-full rounded-lg border bg-white px-3.5 py-2.5 text-base sm:text-sm text-navy-900 placeholder:text-navy-400',
            'transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
            'dark:bg-night-surface dark:text-night-text dark:placeholder:text-slate-500 dark:focus:border-brand-400',
            errors.coverMessage
              ? 'border-rose-500 dark:border-rose-500'
              : 'border-navy-300 dark:border-night-border'
          )}
        />
        {errors.coverMessage && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {errors.coverMessage}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className="w-full sm:w-auto">
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          isLoading={isSubmitting}
          leftIcon={<Send className="h-4 w-4" />}
          className="w-full sm:w-auto"
        >
          Submit Proposal
        </Button>
      </div>
    </form>
  );
}
