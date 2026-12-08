import React, { useMemo, useState } from 'react';
import { Calendar, IndianRupee, Send } from 'lucide-react';
import { Badge, Button, Input, Select } from '../common';
import FileUpload from './FileUpload';
import { TASK_CATEGORIES } from '../../utils/constants';
import { cn } from '../../utils/cn';
import { parseSkillsInput, validateTaskForm } from '../../utils/validators';

/**
 * Reusable mobile-first Task Creation / Editing form.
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
  });
  const [errors, setErrors] = useState({});

  const parsedSkills = useMemo(() => parseSkillsInput(values.skillsInput), [values.skillsInput]);

  const handleChange = (field) => (e) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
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
