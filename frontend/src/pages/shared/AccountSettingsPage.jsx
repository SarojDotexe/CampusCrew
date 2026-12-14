import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Palette, RotateCcw, Shield } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, Modal, ThemeToggle } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

/**
 * Dashboard Settings view for account session details and notification preferences.
 */
export default function AccountSettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);

  const handleSignOut = async () => {
    await logout();
    setSignOutModalOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <DashboardLayout
      title="Account Settings"
      subtitle="Manage your session details and notification preferences"
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <section className="card-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Shield className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">Account &amp; Role</h2>
            </div>
            <Badge variant="primary" className="capitalize">
              {user?.role}
            </Badge>
          </div>
          <p className="text-sm text-navy-600 dark:text-slate-300">
            Signed in as <span className="font-medium text-navy-900 dark:text-night-text">{user?.email}</span>. Your
            session and role permissions are authenticated by the CampusCrew backend API via
            HttpOnly JWT cookies.
          </p>
        </section>

        <AppearanceSettingsCard />

        <section className="card-surface p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">Notification Preferences</h2>
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 rounded-xl border border-navy-200 dark:border-night-border p-3.5">
            <div>
              <p className="text-sm font-medium text-navy-900 dark:text-night-text">Proposal &amp; Message Updates</p>
              <p className="text-xs text-navy-500 dark:text-night-muted">
                Email notifications are planned for a future release.
              </p>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="h-5 w-5 rounded border-navy-300 dark:border-night-border dark:bg-night-surface text-brand-600 focus:ring-brand-500"
            />
          </label>
        </section>

        <section className="card-surface p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">Session Security</h2>
            <p className="text-xs sm:text-sm text-navy-600 dark:text-slate-300">
              End your active authenticated session and clear cookie/in-memory credentials on this
              device.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setSignOutModalOpen(true)}
            leftIcon={<LogOut className="h-4 w-4" />}
            className="shrink-0"
          >
            Sign Out
          </Button>
        </section>
      </div>

      <Modal
        isOpen={signOutModalOpen}
        onClose={() => setSignOutModalOpen(false)}
        title="Sign out of CampusCrew?"
        description="This ends your active backend session on this browser."
        footer={
          <>
            <Button variant="outline" onClick={() => setSignOutModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleSignOut}>
              Sign Out
            </Button>
          </>
        }
      >
        <p className="text-sm text-navy-600 dark:text-slate-300">
          You can sign back in anytime with your CampusCrew student credentials.
        </p>
      </Modal>
    </DashboardLayout>
  );
}

function AppearanceSettingsCard() {
  const { theme, hasStoredPreference, resetToSystem } = useTheme();

  return (
    <section className="card-surface p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Palette className="h-5 w-5 text-brand-600 dark:text-brand-400" />
          <h2 className="text-base font-semibold text-navy-900 dark:text-night-text">Appearance</h2>
        </div>
        <Badge variant="default" size="sm">
          {hasStoredPreference ? 'Custom Preference' : 'System Default'}
        </Badge>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-navy-200 dark:border-night-border p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-navy-900 dark:text-night-text">Theme Mode</p>
          <p className="text-xs text-navy-500 dark:text-night-muted">
            Currently using {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}. Saved automatically in
            this browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ThemeToggle variant="segmented" />
          {hasStoredPreference && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetToSystem}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              System
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
