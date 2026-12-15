import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  EyeOff,
  Laptop,
  MapPin,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, EmptyState, Loader } from '../../components/common';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminReasonModal from '../../components/admin/AdminReasonModal';
import { adminService } from '../../services/adminService';
import { TASK_CATEGORIES } from '../../utils/constants';
import { formatCurrency, formatDate, getStatusBadgeVariant } from '../../utils/formatters';

function getModerationBadgeVariant(modStatus) {
  if (modStatus === 'removed') return 'danger';
  if (modStatus === 'hidden') return 'warning';
  return 'success';
}

export default function AdminTasksPage() {
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [category, setCategory] = useState('all');
  const [moderationStatus, setModerationStatus] = useState('all');
  const [isPhysicalRequired, setIsPhysicalRequired] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [pendingAction, setPendingAction] = useState(null); // { task, nextStatus }
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState('');

  const loadTasks = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminService.listTasks({
        page,
        limit: 15,
        category,
        moderationStatus,
        isPhysicalRequired,
        search,
      });
      setTasks(data.tasks);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message || 'Unable to load tasks.');
    } finally {
      setIsLoading(false);
    }
  }, [page, category, moderationStatus, isPhysicalRequired, search]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleConfirmModeration = async ({ reason }) => {
    if (!pendingAction?.task) return;
    setIsMutating(true);
    setActionError('');
    try {
      await adminService.moderateTask(pendingAction.task.id, {
        moderationStatus: pendingAction.nextStatus,
        reason,
      });
      setPendingAction(null);
      await loadTasks();
    } catch (err) {
      setActionError(err.message || 'Unable to update task moderation status.');
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <DashboardLayout
      title="Task Moderation"
      subtitle="Filter marketplace tasks, inspect physical/online tags, and hide or remove policy violations"
    >
      <section className="card-surface p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400 dark:text-night-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search tasks by title or keywords..."
            className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white pl-10 pr-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Categories</option>
          {TASK_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by moderation status"
          value={moderationStatus}
          onChange={(e) => {
            setModerationStatus(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">All Moderation States</option>
          <option value="visible">Visible</option>
          <option value="hidden">Hidden</option>
          <option value="removed">Removed</option>
        </select>
        <select
          aria-label="Filter by physical requirement"
          value={isPhysicalRequired}
          onChange={(e) => {
            setIsPhysicalRequired(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text"
        >
          <option value="all">Physical & Online</option>
          <option value="true">Physical Only</option>
          <option value="false">Online Only</option>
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
        <Loader label="Loading tasks..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No matching tasks"
          description="No marketplace tasks match your current filters."
        />
      ) : (
        <section className="card-surface p-4 sm:p-6 space-y-4">
          <div className="divide-y divide-navy-100 dark:divide-night-border">
            {tasks.map((task) => {
              const mod = task.moderationStatus || 'visible';
              return (
                <div
                  key={task.id}
                  className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-navy-900 dark:text-night-text">
                        {task.title}
                      </p>
                      <Badge variant={getStatusBadgeVariant(task.status)} size="sm">
                        {task.status}
                      </Badge>
                      <Badge variant={getModerationBadgeVariant(mod)} size="sm" dot className="capitalize">
                        {mod}
                      </Badge>
                      <Badge variant="default" size="sm">
                        {task.isPhysicalRequired ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> Physical
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Laptop className="h-3 w-3" /> Online
                          </span>
                        )}
                      </Badge>
                    </div>
                    <p className="text-xs text-navy-600 dark:text-night-muted">
                      Client: {task.clientName} • {task.category} • Budget:{' '}
                      <span className="font-semibold text-navy-900 dark:text-night-text">
                        {formatCurrency(task.budget)}
                      </span>{' '}
                      • Posted {formatDate(task.createdAt)}
                    </p>
                    {task.pickupPreview && (
                      <p className="text-xs text-navy-500 dark:text-slate-400">
                        Pickup Area: {task.pickupPreview.locationName}, {task.pickupPreview.city},{' '}
                        {task.pickupPreview.state}
                      </p>
                    )}
                    {task.moderationReason && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Moderation note: {task.moderationReason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {mod !== 'visible' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setActionError('');
                          setPendingAction({ task, nextStatus: 'visible' });
                        }}
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      >
                        Restore Visible
                      </Button>
                    )}
                    {mod !== 'hidden' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActionError('');
                          setPendingAction({ task, nextStatus: 'hidden' });
                        }}
                        leftIcon={<EyeOff className="h-3.5 w-3.5" />}
                      >
                        Hide
                      </Button>
                    )}
                    {mod !== 'removed' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setActionError('');
                          setPendingAction({ task, nextStatus: 'removed' });
                        }}
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <AdminPagination pagination={pagination} onPageChange={setPage} />
        </section>
      )}

      <AdminReasonModal
        isOpen={Boolean(pendingAction)}
        onClose={() => !isMutating && setPendingAction(null)}
        onConfirm={handleConfirmModeration}
        title={
          pendingAction?.nextStatus === 'visible'
            ? 'Restore Task Visibility'
            : pendingAction?.nextStatus === 'hidden'
              ? 'Hide Task from Marketplace'
              : 'Remove Fraudulent / Prohibited Task'
        }
        description={pendingAction?.task?.title}
        confirmLabel={
          pendingAction?.nextStatus === 'visible'
            ? 'Restore Task'
            : pendingAction?.nextStatus === 'hidden'
              ? 'Hide Task'
              : 'Remove Task'
        }
        confirmVariant={pendingAction?.nextStatus === 'visible' ? 'primary' : 'danger'}
        isSubmitting={isMutating}
        error={actionError}
      />
    </DashboardLayout>
  );
}
