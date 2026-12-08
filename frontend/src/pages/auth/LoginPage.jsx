import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, GraduationCap, Lock, Mail, Sparkles } from 'lucide-react';
import { PublicLayout } from '../../components/layout';
import { Button, Input, Modal } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { USER_ROLES } from '../../utils/constants';
import { validateLoginForm } from '../../utils/validators';

function getRoleDashboardPath(role) {
  return role === USER_ROLES.FREELANCER ? '/freelancer/dashboard' : '/client/dashboard';
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, user, isAuthenticated } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getRoleDashboardPath(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (submitError) setSubmitError('');
  };

  const fillDemoAccount = (role) => {
    setErrors({});
    setSubmitError('');
    if (role === USER_ROLES.CLIENT) {
      setForm({ email: 'rohan.client@campuscrew.dev', password: 'Password@123' });
    } else {
      setForm({ email: 'ananya.dev@campuscrew.dev', password: 'Password@123' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateLoginForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    try {
      const loggedInUser = await login(form);
      const fromPath = location.state?.from?.pathname;
      const fallbackPath = getRoleDashboardPath(loggedInUser.role);
      navigate(fromPath || fallbackPath, { replace: true });
    } catch (err) {
      setSubmitError(err.message || 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="container-app py-8 sm:py-14">
        <div className="mx-auto max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
              <GraduationCap className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Welcome back</h1>
            <p className="text-sm text-navy-600">
              Sign in to manage your campus tasks, proposals, and active projects.
            </p>
          </div>

          <div className="card-surface p-5 sm:p-8 space-y-5">
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="College or Personal Email"
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
                value={form.email}
                onChange={handleChange('email')}
                error={errors.email}
                leftIcon={<Mail className="h-4 w-4" />}
                required
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange('password')}
                error={errors.password}
                leftIcon={<Lock className="h-4 w-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md text-navy-500 hover:bg-navy-100"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
                required
              />

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-navy-700 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
                  />
                  <span>Remember me</span>
                </label>

                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  Forgot password?
                </button>
              </div>

              <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isSubmitting}>
                Sign In
              </Button>
            </form>

            {/* Quick Demo Fill */}
            <div className="border-t border-navy-100 pt-4 space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy-500">
                <Sparkles className="h-3.5 w-3.5 text-brand-600" />
                Quick Demo Accounts (MVP)
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fillDemoAccount(USER_ROLES.CLIENT)}
                >
                  Fill Client Demo
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fillDemoAccount(USER_ROLES.FREELANCER)}
                >
                  Fill Freelancer Demo
                </Button>
              </div>
            </div>
          </div>

          <p className="text-center text-sm text-navy-600">
            New to CampusCrew?{' '}
            <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
              Create an account
            </Link>
          </p>
        </div>
      </section>

      <Modal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        title="Password Reset (Prototype Notice)"
        description="Placeholder for future backend email recovery."
        footer={
          <Button variant="primary" onClick={() => setForgotModalOpen(false)}>
            Understood
          </Button>
        }
      >
        <p className="text-sm text-navy-600 leading-relaxed">
          Self-service password reset links will be enabled once the Express.js + MongoDB backend
          and email service are connected. For this V1 prototype, you can use the Quick Demo Account
          buttons on the login form or register a new student account.
        </p>
      </Modal>
    </PublicLayout>
  );
}
