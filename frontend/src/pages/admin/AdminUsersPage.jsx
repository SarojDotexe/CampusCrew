import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Eye,
  KeyRound,
  Search,
  ShieldOff,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Avatar, Badge, Button, EmptyState, Loader, Modal } from '../../components/common';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminReasonModal from '../../components/admin/AdminReasonModal';
import { adminService } from '../../services/adminService';
import { formatDate } from '../../utils/formatters';

function getAccountBadgeVariant(status) {
  if (status === 'banned') return 'danger';
  if (status === 'suspended') return 'warning';
  return 'success';
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [role, setRole] = useState('all');
  const [accountStatus, setAccountStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [modalAction, setModalAction] = useState(null); // { type: 'suspend'|'ban'|'reactivate'|'revoke', user }
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState('');

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminService.listUsers({ page, limit: 15, role, accountStatus, search });
      setUsers(data.users);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message || 'Unable to load users.');
    } finally {
      setIsLoading(false);
    }
  }, [page, role, accountStatus, search]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleInspectUser = async (userId) => {
    setDetailModalOpen(true);
    setSelectedDetail(null);
    setIsLoadingDetail(true);
    try {
      const data = await adminService.getUserDetails(userId);
      setSelectedDetail(data);
    } catch (err) {
      setError(err.message || 'Unable to load user details.');
      setDetailModalOpen(false);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleConfirmModeration = async ({ reason, durationDays }) => {
    if (!modalAction?.user) return;
    setIsMutating(true);
    setActionError('');
    try {
      const userId = modalAction.user.id;
      if (modalAction.type === 'suspend') {
        await adminService.suspendUser(userId, { reason, durationDays });
      } else if (modalAction.type === 'ban') {
        await adminService.banUser(userId, { reason });
      } else if (modalAction.type === 'reactivate') {
        await adminService.reactivateUser(userId, { reason });
      } else if (modalAction.type === 'revoke') {
        await adminService.revokeUserSessions(userId, { reason });
      }
      setModalAction(null);
      await loadUsers();
    } catch (err) {
      setActionError(err.message || 'Action failed.');
    } finally {
      setIsMutating(false);
    }
  };

  const modalTitleMap = {
    suspend: 'Suspend User Account',
    ban: 'Permanently Ban User Account',
    reactivate: 'Reactivate User Account',
    revoke: 'Revoke Active Sessions',
  };

  return (
    <DashboardLayout
      title="User Management"
      subtitle="Search registered accounts, inspect activity, and enforce safety actions"
    >
      <section className="card-surface p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400 dark:text-night-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, email, or college..."
            className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white pl-10 pr-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
          />
        </div>
        <select
          aria-label="Filter by role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Roles</option>
          <option value="client">Clients</option>
          <option value="freelancer">Freelancers</option>
          <option value="admin">Admins</option>
        </select>
        <select
          aria-label="Filter by account status"
          value={accountStatus}
          onChange={(e) => {
            setAccountStatus(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="banned">Banned</option>
        </select>
      </section>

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
        <Loader label="Loading users..." />
      ) : users.length === 0 ? (
        <EmptyState
          title="No matching users"
          description="Try broadening your search query or adjusting the role/status filters."
        />
      ) : (
        <section className="card-surface p-4 sm:p-6 space-y-4">
          <div className="divide-y divide-navy-100 dark:divide-night-border">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Avatar src={u.avatar} name={u.fullName} size="md" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-navy-900 dark:text-night-text">
                        {u.fullName}
                      </p>
                      <Badge variant="primary" size="sm" className="capitalize">
                        {u.role}
                      </Badge>
                      <Badge
                        variant={getAccountBadgeVariant(u.accountStatus)}
                        size="sm"
                        dot
                        className="capitalize"
                      >
                        {u.accountStatus || 'active'}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-navy-600 dark:text-night-muted">
                      {u.email}
                      {u.college ? ` • ${u.college}` : ''}
                    </p>
                    {u.suspendedUntil && u.accountStatus === 'suspended' && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Suspended until {formatDate(u.suspendedUntil)}
                      </p>
                    )}
                    {u.moderationReason && (
                      <p className="text-xs text-navy-500 dark:text-slate-400">
                        Note: {u.moderationReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleInspectUser(u.id)}
                    leftIcon={<Eye className="h-3.5 w-3.5" />}
                  >
                    Activity
                  </Button>

                  {u.role !== 'admin' && (
                    <>
                      {u.accountStatus !== 'active' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setActionError('');
                            setModalAction({ type: 'reactivate', user: u });
                          }}
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        >
                          Reactivate
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setActionError('');
                            setModalAction({ type: 'suspend', user: u });
                          }}
                          leftIcon={<ShieldOff className="h-3.5 w-3.5" />}
                        >
                          Suspend
                        </Button>
                      )}

                      {u.accountStatus !== 'banned' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            setActionError('');
                            setModalAction({ type: 'ban', user: u });
                          }}
                          leftIcon={<Ban className="h-3.5 w-3.5" />}
                        >
                          Ban
                        </Button>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setActionError('');
                          setModalAction({ type: 'revoke', user: u });
                        }}
                        leftIcon={<KeyRound className="h-3.5 w-3.5" />}
                      >
                        Revoke Sessions
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <AdminPagination pagination={pagination} onPageChange={setPage} />
        </section>
      )}

      {/* User Activity Inspection Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="User Activity Summary"
        description={selectedDetail?.user?.email}
      >
        {isLoadingDetail ? (
          <Loader label="Loading activity metrics..." />
        ) : selectedDetail ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-navy-50 dark:bg-night-surface p-3">
                <p className="text-xs text-navy-500 dark:text-night-muted">Tasks Posted</p>
                <p className="text-lg font-bold text-navy-900 dark:text-night-text">
                  {selectedDetail.activitySummary?.tasksPosted ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-navy-50 dark:bg-night-surface p-3">
                <p className="text-xs text-navy-500 dark:text-night-muted">Proposals Sent</p>
                <p className="text-lg font-bold text-navy-900 dark:text-night-text">
                  {selectedDetail.activitySummary?.proposalsSubmitted ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-navy-50 dark:bg-night-surface p-3">
                <p className="text-xs text-navy-500 dark:text-night-muted">Orders (Client / Fl)</p>
                <p className="text-lg font-bold text-navy-900 dark:text-night-text">
                  {selectedDetail.activitySummary?.ordersAsClient ?? 0} /{' '}
                  {selectedDetail.activitySummary?.ordersAsFreelancer ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-navy-50 dark:bg-night-surface p-3">
                <p className="text-xs text-navy-500 dark:text-night-muted">Reports Against</p>
                <p className="text-lg font-bold text-rose-600 dark:text-rose-400">
                  {selectedDetail.activitySummary?.reportsAgainst ?? 0}
                </p>
              </div>
            </div>
            <p className="text-xs text-navy-500 dark:text-night-muted">
              Joined: {formatDate(selectedDetail.user?.createdAt)} • Token Version:{' '}
              {selectedDetail.user?.tokenVersion ?? 0}
            </p>
          </div>
        ) : null}
      </Modal>

      <AdminReasonModal
        isOpen={Boolean(modalAction)}
        onClose={() => !isMutating && setModalAction(null)}
        onConfirm={handleConfirmModeration}
        title={modalTitleMap[modalAction?.type] || 'Moderate User'}
        description={
          modalAction?.user
            ? `${modalAction.user.fullName} (${modalAction.user.email})`
            : undefined
        }
        confirmLabel={
          modalAction?.type === 'reactivate'
            ? 'Reactivate Account'
            : modalAction?.type === 'revoke'
              ? 'Revoke Sessions'
              : modalAction?.type === 'suspend'
                ? 'Suspend User'
                : 'Ban User'
        }
        confirmVariant={modalAction?.type === 'reactivate' ? 'primary' : 'danger'}
        showDurationDays={modalAction?.type === 'suspend'}
        isSubmitting={isMutating}
        error={actionError}
      />
    </DashboardLayout>
  );
}
