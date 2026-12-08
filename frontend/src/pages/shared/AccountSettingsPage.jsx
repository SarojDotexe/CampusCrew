import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Shield } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, Modal } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { STORAGE_KEYS } from '../../utils/constants';

/**
 * Dashboard Settings view for prototype preferences and demo database reset.
 */
export default function AccountSettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const handleResetDemoData = () => {
    localStorage.removeItem(STORAGE_KEYS.DB);
    logout();
    setResetModalOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <DashboardLayout
      title="Account Settings"
      subtitle="Manage prototype preferences and local demo data"
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <section className="card-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Shield className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-semibold text-navy-900">Account &amp; Role</h2>
            </div>
            <Badge variant="primary" className="capitalize">
              {user?.role}
            </Badge>
          </div>
          <p className="text-sm text-navy-600">
            Signed in as <span className="font-medium text-navy-900">{user?.email}</span>. Role
            permissions are active for the frontend prototype and will be enforced via JWT on the
            Express backend.
          </p>
        </section>

        <section className="card-surface p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-navy-900">Preferences (UI Preview)</h2>
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 rounded-xl border border-navy-200 p-3.5">
            <div>
              <p className="text-sm font-medium text-navy-900">Proposal &amp; Message Updates</p>
              <p className="text-xs text-navy-500">
                Placeholder toggle for future email/push notifications.
              </p>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="h-5 w-5 rounded border-navy-300 text-brand-600 focus:ring-brand-500"
            />
          </label>
        </section>

        <section className="card-surface p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-navy-900">Reset Prototype Demo Data</h2>
            <p className="text-xs sm:text-sm text-navy-600">
              Restores tasks, proposals, and users in localStorage back to the initial seed dataset.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setResetModalOpen(true)}
            leftIcon={<RefreshCw className="h-4 w-4" />}
            className="shrink-0"
          >
            Reset Demo Data
          </Button>
        </section>
      </div>

      <Modal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Prototype Database?"
        description="This clears custom tasks/proposals created in localStorage and signs you out."
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleResetDemoData}>
              Reset &amp; Sign Out
            </Button>
          </>
        }
      >
        <p className="text-sm text-navy-600">
          You can immediately sign back in using the Quick Demo Account buttons on the login page.
        </p>
      </Modal>
    </DashboardLayout>
  );
}
