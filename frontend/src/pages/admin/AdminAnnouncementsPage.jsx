import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Megaphone, Plus, PowerOff } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, EmptyState, Loader, Modal } from '../../components/common';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminReasonModal from '../../components/admin/AdminReasonModal';
import { adminService } from '../../services/adminService';
import { formatDate } from '../../utils/formatters';

function getSeverityBadgeVariant(severity) {
  if (severity === 'critical') return 'danger';
  if (severity === 'warning') return 'warning';
  if (severity === 'success') return 'success';
  return 'info';
}

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    message: '',
    severity: 'info',
    audience: 'all',
    expiresAt: '',
    reason: '',
  });
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');

  const loadAnnouncements = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminService.listAnnouncements({ page, limit: 15 });
      setAnnouncements(data.announcements);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message || 'Unable to load announcements.');
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 3 || form.message.trim().length < 5 || form.reason.trim().length < 5) {
      setCreateError('Please provide a valid title, message, and audit reason (5+ characters).');
      return;
    }
    setIsCreating(true);
    setCreateError('');
    try {
      await adminService.createAnnouncement({
        title: form.title.trim(),
        message: form.message.trim(),
        severity: form.severity,
        audience: form.audience,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        reason: form.reason.trim(),
      });
      setCreateModalOpen(false);
      setForm({ title: '', message: '', severity: 'info', audience: 'all', expiresAt: '', reason: '' });
      await loadAnnouncements();
    } catch (err) {
      setCreateError(err.message || 'Unable to publish announcement.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeactivate = async ({ reason }) => {
    if (!deactivateTarget) return;
    setIsDeactivating(true);
    setDeactivateError('');
    try {
      await adminService.deactivateAnnouncement(deactivateTarget.id, { reason });
      setDeactivateTarget(null);
      await loadAnnouncements();
    } catch (err) {
      setDeactivateError(err.message || 'Unable to deactivate announcement.');
    } finally {
      setIsDeactivating(false);
    }
  };

  return (
    <DashboardLayout
      title="Platform Announcements"
      subtitle="Broadcast live banners to all users, clients, or freelancers"
      action={
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => {
            setCreateError('');
            setCreateModalOpen(true);
          }}
          leftIcon={<Plus className="h-4 w-4" />}
        >
          New Announcement
        </Button>
      }
    >
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <Loader label="Loading announcements..." />
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No platform announcements yet"
          description="Publish an announcement to notify students about updates, safety tips, or downtime."
        />
      ) : (
        <section className="card-surface p-4 sm:p-6 space-y-4">
          <div className="divide-y divide-navy-100 dark:divide-night-border">
            {announcements.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-navy-900 dark:text-night-text">{item.title}</p>
                    <Badge variant={getSeverityBadgeVariant(item.severity)} size="sm" className="capitalize">
                      {item.severity}
                    </Badge>
                    <Badge variant="primary" size="sm" className="capitalize">
                      Audience: {item.audience}
                    </Badge>
                    <Badge variant={item.isActive ? 'success' : 'default'} size="sm" dot>
                      {item.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-sm text-navy-700 dark:text-slate-300">{item.message}</p>
                  <p className="text-xs text-navy-500 dark:text-night-muted">
                    Created {formatDate(item.createdAt)} by {item.createdByName}
                    {item.expiresAt ? ` • Expires ${formatDate(item.expiresAt)}` : ''}
                  </p>
                </div>

                {item.isActive && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDeactivateError('');
                      setDeactivateTarget(item);
                    }}
                    leftIcon={<PowerOff className="h-3.5 w-3.5" />}
                    className="shrink-0"
                  >
                    Deactivate
                  </Button>
                )}
              </div>
            ))}
          </div>
          <AdminPagination pagination={pagination} onPageChange={setPage} />
        </section>
      )}

      <Modal
        isOpen={createModalOpen}
        onClose={() => !isCreating && setCreateModalOpen(false)}
        title="Publish Platform Announcement"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {createError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{createError}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200">
              Title *
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Zero Commission Launch Notice"
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200">
              Message *
            </label>
            <textarea
              rows={3}
              required
              maxLength={2000}
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              placeholder="Announcement details visible to users..."
              className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200">
                Severity
              </label>
              <select
                value={form.severity}
                onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
                className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
              >
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200">
                Target Audience
              </label>
              <select
                value={form.audience}
                onChange={(e) => setForm((p) => ({ ...p, audience: e.target.value }))}
                className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
              >
                <option value="all">All Users</option>
                <option value="clients">Clients Only</option>
                <option value="freelancers">Freelancers Only</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200">
              Expires At (Optional)
            </label>
            <input
              type="datetime-local"
              value={form.expiresAt}
              onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200">
              Audit Reason *
            </label>
            <input
              type="text"
              required
              maxLength={500}
              value={form.reason}
              onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Why is this announcement being published?"
              className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateModalOpen(false)}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isCreating}>
              Publish Announcement
            </Button>
          </div>
        </form>
      </Modal>

      <AdminReasonModal
        isOpen={Boolean(deactivateTarget)}
        onClose={() => !isDeactivating && setDeactivateTarget(null)}
        onConfirm={handleDeactivate}
        title="Deactivate Announcement"
        description={deactivateTarget?.title}
        confirmLabel="Deactivate"
        confirmVariant="danger"
        isSubmitting={isDeactivating}
        error={deactivateError}
      />
    </DashboardLayout>
  );
}
