import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  User,
  Wrench,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout';
import { Badge, Button, Input, Select } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { ACADEMIC_YEARS, USER_ROLES } from '../../utils/constants';
import { cn } from '../../utils/cn';
import { parseSkillsInput, validateRegistrationForm } from '../../utils/validators';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { register, user, isAuthenticated } = useAuth();

  const initialRole =
    searchParams.get('role') === USER_ROLES.FREELANCER
      ? USER_ROLES.FREELANCER
      : USER_ROLES.CLIENT;

  const [form, setForm] = useState({
    role: initialRole,
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    college: '',
    program: '',
    academicYear: '',
    skillsInput: '',
    bio: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      const target =
        user.role === USER_ROLES.FREELANCER ? '/freelancer/dashboard' : '/client/dashboard';
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const parsedSkills = useMemo(() => parseSkillsInput(form.skillsInput), [form.skillsInput]);

  const handleFieldChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (submitError) setSubmitError('');
  };

  const handleRoleSelect = (role) => {
    setForm((prev) => ({ ...prev, role }));
    setErrors({});
    setSubmitError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateRegistrationForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    try {
      const createdUser = await register(form);
      const target =
        createdUser.role === USER_ROLES.FREELANCER
          ? '/freelancer/dashboard'
          : '/client/dashboard';
      navigate(target, { replace: true });
    } catch (err) {
      setSubmitError(err.message || 'Unable to create account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFreelancer = form.role === USER_ROLES.FREELANCER;

  return (
    <PublicLayout>
      <section className="container-app py-8 sm:py-12">
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 dark:bg-brand-600 text-white shadow-sm">
              <GraduationCap className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-navy-900 dark:text-night-text sm:text-3xl">
              Join CampusCrew
            </h1>
            <p className="text-sm sm:text-base text-navy-600 dark:text-night-muted">
              Choose how you want to participate in the student marketplace.
            </p>
          </div>

          <div className="card-surface p-5 sm:p-8 space-y-6">
            {/* Role Selection */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-navy-800 dark:text-slate-200">
                Select Your Role <span className="text-rose-600 dark:text-rose-400">*</span>
              </span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleRoleSelect(USER_ROLES.CLIENT)}
                  aria-pressed={form.role === USER_ROLES.CLIENT}
                  className={cn(
                    'flex min-h-[76px] items-start gap-3 rounded-xl border p-4 text-left transition-all',
                    form.role === USER_ROLES.CLIENT
                      ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-500/15 ring-2 ring-brand-500/20'
                      : 'border-navy-200 dark:border-night-border bg-white dark:bg-night-surface hover:border-navy-300 dark:hover:border-slate-500'
                  )}
                >
                  <div
                    className={cn(
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                      form.role === USER_ROLES.CLIENT
                        ? 'bg-brand-600 text-white'
                        : 'bg-navy-100 dark:bg-night-card text-navy-600 dark:text-night-muted'
                    )}
                  >
                    <Briefcase className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-navy-900 dark:text-night-text">I’m a Client</p>
                    <p className="mt-0.5 text-xs text-navy-600 dark:text-night-muted">
                      Post tasks &amp; hire talented students.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleRoleSelect(USER_ROLES.FREELANCER)}
                  aria-pressed={form.role === USER_ROLES.FREELANCER}
                  className={cn(
                    'flex min-h-[76px] items-start gap-3 rounded-xl border p-4 text-left transition-all',
                    form.role === USER_ROLES.FREELANCER
                      ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-500/15 ring-2 ring-brand-500/20'
                      : 'border-navy-200 dark:border-night-border bg-white dark:bg-night-surface hover:border-navy-300 dark:hover:border-slate-500'
                  )}
                >
                  <div
                    className={cn(
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                      form.role === USER_ROLES.FREELANCER
                        ? 'bg-brand-600 text-white'
                        : 'bg-navy-100 dark:bg-night-card text-navy-600 dark:text-night-muted'
                    )}
                  >
                    <Wrench className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-navy-900 dark:text-night-text">I’m a Freelancer</p>
                    <p className="mt-0.5 text-xs text-navy-600 dark:text-night-muted">
                      Offer skills, bid on tasks &amp; earn.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 p-3.5 text-sm text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Common Fields */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  placeholder="e.g., Aarav Sharma"
                  value={form.fullName}
                  onChange={handleFieldChange('fullName')}
                  error={errors.fullName}
                  leftIcon={<User className="h-4 w-4" />}
                  required
                />
                <Input
                  label="Email Address"
                  type="email"
                  autoComplete="email"
                  placeholder="you@university.edu"
                  value={form.email}
                  onChange={handleFieldChange('email')}
                  error={errors.email}
                  leftIcon={<Mail className="h-4 w-4" />}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Min. 6 characters"
                  value={form.password}
                  onChange={handleFieldChange('password')}
                  error={errors.password}
                  leftIcon={<Lock className="h-4 w-4" />}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-md text-navy-500 dark:text-night-muted hover:bg-navy-100 dark:hover:bg-night-hover"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  required
                />

                <Input
                  label="Confirm Password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={handleFieldChange('confirmPassword')}
                  error={errors.confirmPassword}
                  leftIcon={<Lock className="h-4 w-4" />}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                      className="inline-flex h-10 w-10 items-center justify-center rounded-md text-navy-500 dark:text-night-muted hover:bg-navy-100 dark:hover:bg-night-hover"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  }
                  required
                />
              </div>

              {/* Conditional Freelancer Fields */}
              {isFreelancer && (
                <div className="space-y-4 rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-50/40 dark:bg-brand-500/10 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-navy-900 dark:text-night-text">
                      Student Freelancer Profile Details
                    </h2>
                    <Badge variant="primary" size="sm">
                      Public Profile Info
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="College Name"
                      placeholder="e.g., Techno India University"
                      value={form.college}
                      onChange={handleFieldChange('college')}
                      error={errors.college}
                      required
                    />
                    <Select
                      label="Current Academic Year"
                      value={form.academicYear}
                      onChange={handleFieldChange('academicYear')}
                      options={ACADEMIC_YEARS}
                      placeholder="Select academic year"
                      error={errors.academicYear}
                      required
                    />
                  </div>

                  <Input
                    label="Program Enrolled"
                    placeholder="e.g., B.Tech Computer Science and Engineering"
                    value={form.program}
                    onChange={handleFieldChange('program')}
                    error={errors.program}
                    required
                  />

                  <div className="space-y-2">
                    <Input
                      label="Skills"
                      placeholder="e.g., React, PowerPoint, Engineering Graphics, Lab Copies"
                      value={form.skillsInput}
                      onChange={handleFieldChange('skillsInput')}
                      error={errors.skillsInput}
                      helperText="Separate multiple skills with commas"
                      required
                    />
                    {parsedSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {parsedSkills.map((skill) => (
                          <Badge key={skill} variant="primary" size="sm">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="freelancer-bio"
                      className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
                    >
                      Short Biography <span className="text-rose-600 dark:text-rose-400">*</span>
                    </label>
                    <textarea
                      id="freelancer-bio"
                      rows={3}
                      value={form.bio}
                      onChange={handleFieldChange('bio')}
                      placeholder="Tell student clients about your strengths, coursework experience, and what tasks you deliver best..."
                      className={cn(
                        'w-full rounded-lg border bg-white dark:bg-night-surface px-3.5 py-2.5 text-base sm:text-sm text-navy-900 dark:text-night-text placeholder:text-navy-400 dark:placeholder:text-night-muted',
                        'transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
                        errors.bio ? 'border-rose-500' : 'border-navy-300 dark:border-night-border'
                      )}
                    />
                    {errors.bio && (
                      <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{errors.bio}</p>
                    )}
                  </div>
                </div>
              )}

              {!isFreelancer && (
                <Input
                  label="College Name (Optional)"
                  placeholder="e.g., Techno India University"
                  value={form.college}
                  onChange={handleFieldChange('college')}
                  helperText="Helps freelancers know your campus context"
                />
              )}

              <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isSubmitting}>
                {isFreelancer ? 'Create Freelancer Account' : 'Create Client Account'}
              </Button>
            </form>
          </div>

          <p className="text-center text-sm text-navy-600 dark:text-night-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300">
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
