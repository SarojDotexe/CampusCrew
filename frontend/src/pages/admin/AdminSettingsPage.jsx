import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Save, Wrench } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Button, Loader } from '../../components/common';
import { usePlatform } from '../../context/PlatformContext';
import { adminService } from '../../services/adminService';

export default function AdminSettingsPage() {
  const { refreshPlatformStatus } = usePlatform();
  const [form, setForm] = useState({
    registrationsEnabled: true,
    taskPostingEnabled: true,
    maintenanceMode: false,
    maintenanceMessage: '',
    supportEmail: '',
  });
  const [reason, setReason] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const s = await adminService.getSettings();
      setForm({
        registrationsEnabled: Boolean(s.registrationsEnabled),
        taskPostingEnabled: Boolean(s.taskPostingEnabled),
        maintenanceMode: Boolean(s.maintenanceMode),
        maintenanceMessage: s.maintenanceMessage || '',
        supportEmail: s.supportEmail || '',
      });
    } catch (err) {
      setError(err.message || 'Unable to load platform settings.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 5) {
      setError('Please enter an audit reason (minimum 5 characters) before saving settings.');
      return;
    }

    setIsSaving(true);
    setError('');
    setSuccessMessage('');
    try {
      await adminService.updateSettings({
        ...form,
        reason: trimmedReason,
      });
      setReason('');
      setSuccessMessage('Platform settings updated and logged in the audit trail.');
      await refreshPlatformStatus();
    } catch (err) {
      setError(err.message || 'Unable to update platform settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Platform Settings"
      subtitle="Control live registrations, task posting gates, maintenance mode, and support contact"
    >
      {isLoading ? (
        <Loader label="Loading platform configuration..." />
      ) : (
        <form onSubmit={handleSubmit} className="card-surface p-5 sm:p-7 space-y-6 max-w-3xl">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="space-y-4">
            <label className="flex items-start justify-between gap-4 rounded-xl border border-navy-200 dark:border-night-border p-4 cursor-pointer">
              <div>
                <p className="font-semibold text-navy-900 dark:text-night-text">
                  Allow New Registrations
                </p>
                <p className="text-xs text-navy-500 dark:text-night-muted">
                  When disabled, `/api/auth/register` rejects new client and freelancer signups.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.registrationsEnabled}
                onChange={(e) =>
                  setForm((p) => ({ ...p, registrationsEnabled: e.target.checked }))
                }
                className="mt-1 h-5 w-5 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-xl border border-navy-200 dark:border-night-border p-4 cursor-pointer">
              <div>
                <p className="font-semibold text-navy-900 dark:text-night-text">
                  Allow New Task Posting
                </p>
                <p className="text-xs text-navy-500 dark:text-night-muted">
                  When disabled, clients cannot publish new tasks while existing orders continue.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.taskPostingEnabled}
                onChange={(e) => setForm((p) => ({ ...p, taskPostingEnabled: e.target.checked }))}
                className="mt-1 h-5 w-5 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-500/10 p-4 cursor-pointer">
              <div className="flex items-start gap-2.5">
                <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-semibold text-navy-900 dark:text-night-text">
                    Maintenance Mode
                  </p>
                  <p className="text-xs text-navy-600 dark:text-amber-200/80">
                    Temporarily locks marketplace APIs (503) for regular users while keeping Admin
                    login and Admin Portal active.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={(e) => setForm((p) => ({ ...p, maintenanceMode: e.target.checked }))}
                className="mt-1 h-5 w-5 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
              />
            </label>
          </div>

          <div>
            <label
              htmlFor="maintenance-msg"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Maintenance Banner Message
            </label>
            <textarea
              id="maintenance-msg"
              rows={2}
              maxLength={500}
              value={form.maintenanceMessage}
              onChange={(e) => setForm((p) => ({ ...p, maintenanceMessage: e.target.value }))}
              className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            />
          </div>

          <div>
            <label
              htmlFor="support-email"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Support Contact Email
            </label>
            <input
              id="support-email"
              type="email"
              maxLength={160}
              value={form.supportEmail}
              onChange={(e) => setForm((p) => ({ ...p, supportEmail: e.target.value }))}
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            />
          </div>

          <div>
            <label
              htmlFor="settings-audit-reason"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Change Reason (Required for Audit Log) *
            </label>
            <input
              id="settings-audit-reason"
              type="text"
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why platform settings are being updated..."
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              isLoading={isSaving}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Save Platform Settings
            </Button>
          </div>
        </form>
      )}
    </DashboardLayout>
  );
}
