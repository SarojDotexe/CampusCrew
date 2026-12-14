import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  FileCheck2,
  Paperclip,
  Plus,
  Star,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, EmptyState, Loader, Modal, SearchBar } from '../../components/common';
import { PickupPointCard } from '../../components/marketplace';
import { useAuth } from '../../hooks/useAuth';
import { taskService } from '../../services/taskService';
import { orderService } from '../../services/orderService';
import { reviewService } from '../../services/reviewService';
import { TASK_STATUSES } from '../../utils/constants';
import {
  formatCurrency,
  formatDate,
  formatDeadlineCountdown,
  getStatusBadgeVariant,
} from '../../utils/formatters';
import { cn } from '../../utils/cn';

const STATUS_TABS = ['All', 'Open', 'In Progress', 'Submitted', 'Completed', 'Cancelled'];

export default function ClientTasksPage() {
  const { user } = useAuth();
  const location = useLocation();

  const [tasks, setTasks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [bannerMessage, setBannerMessage] = useState(
    location.state?.createdTaskTitle
      ? `Task "${location.state.createdTaskTitle}" published and is now visible in My Tasks.`
      : ''
  );

  // Review modal state
  const [reviewOrder, setReviewOrder] = useState(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Attachment notice
  const [downloadNotice, setDownloadNotice] = useState('');

  const loadAll = async () => {
    setIsLoading(true);
    try {
      const [taskList, orderList] = await Promise.all([
        taskService.getTasksByClient(user.id),
        orderService.getOrdersForClient(user.id),
      ]);
      setTasks(taskList);
      setOrders(orderList);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const ordersByTaskId = useMemo(() => {
    const map = new Map();
    orders.forEach((o) => map.set(o.taskId, o));
    return map;
  }, [orders]);

  const combinedTasks = tasks;

  const filteredTasks = useMemo(() => {
    return combinedTasks.filter((task) => {
      const matchesStatus = statusFilter === 'All' || task.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        task.title.toLowerCase().includes(q) ||
        task.category.toLowerCase().includes(q) ||
        (task.requiredSkills || []).some((s) => s.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }, [combinedTasks, statusFilter, searchQuery]);

  const handleCancelTask = async (taskId) => {
    const updated = await taskService.cancelTask(taskId, user);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    setBannerMessage(`Task "${updated.title}" has been cancelled.`);
  };

  const handleMarkCompleted = async (order) => {
    await orderService.markOrderCompleted(order.id, user);
    await loadAll();
    setBannerMessage(
      `Marked "${order.taskTitle}" as Completed! You can now rate and review ${order.freelancerName}.`
    );
  };

  const openReviewModal = (order) => {
    setReviewOrder(order);
    setRating(5);
    setReviewComment('');
    setReviewError('');
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewComment.trim() || reviewComment.trim().length < 10) {
      setReviewError('Please write a review of at least 10 characters.');
      return;
    }

    setIsSubmittingReview(true);
    setReviewError('');
    try {
      await reviewService.submitReview(
        { orderId: reviewOrder.id, rating, comment: reviewComment },
        user
      );
      await loadAll();
      setBannerMessage(
        `Review submitted (${rating}/5 ★) for ${reviewOrder.freelancerName}. Their profile rating has been updated.`
      );
      setReviewOrder(null);
    } catch (err) {
      setReviewError(err.message || 'Could not submit review.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  return (
    <DashboardLayout
      title="My Posted Tasks"
      subtitle="Track proposals, review submitted work, and complete orders"
      action={
        <Link to="/client/tasks/create">
          <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
            <span className="hidden sm:inline">New Task</span>
            <span className="sm:hidden">New</span>
          </Button>
        </Link>
      }
    >
      {bannerMessage && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>{bannerMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMessage('')}
            className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="card-surface p-4 space-y-4">
        <SearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Filter your tasks by title, category, or skill..."
        />

        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={cn(
                'min-h-[38px] rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors',
                statusFilter === tab
                  ? 'bg-navy-900 dark:bg-brand-600 text-white'
                  : 'bg-navy-100 dark:bg-night-surface text-navy-700 dark:text-slate-300 hover:bg-navy-200 dark:hover:bg-night-hover'
              )}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Loader label="Loading your posted tasks..." />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="No matching tasks found"
          description="Post a new task or adjust your status/search filters."
          action={
            <Link to="/client/tasks/create">
              <Button leftIcon={<Plus className="h-4 w-4" />}>Post a Task</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredTasks.map((task) => {
            const order = ordersByTaskId.get(task.id);
            return (
              <article key={task.id} className="card-surface p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={getStatusBadgeVariant(task.status)} size="sm" dot>
                        {task.status}
                      </Badge>
                      <Badge variant="default" size="sm">
                        {task.category}
                      </Badge>
                      <Badge variant={task.isPhysicalRequired ? 'warning' : 'info'} size="sm">
                        {task.isPhysicalRequired ? 'Physical Task' : 'Online Task'}
                      </Badge>
                      <span className="text-xs text-navy-500 dark:text-night-muted">
                        Posted {formatDate(task.createdAt)}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-semibold text-navy-900 dark:text-night-text">
                      {task.title}
                    </h2>
                    <p className="text-sm text-navy-600 dark:text-night-muted line-clamp-2">{task.description}</p>
                  </div>

                  <div className="shrink-0 rounded-xl bg-navy-50 dark:bg-night-surface px-4 py-2.5 text-left sm:text-right">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                      {order ? 'Agreed Price' : 'Budget'}
                    </p>
                    <p className="text-lg font-bold text-navy-900 dark:text-night-text">
                      {formatCurrency(order ? order.agreedPrice : task.budget)}
                    </p>
                  </div>
                </div>

                {task.isPhysicalRequired && task.pickupPoint && (
                  <PickupPointCard
                    isPhysicalRequired={task.isPhysicalRequired}
                    pickupPoint={task.pickupPoint}
                  />
                )}

                {/* Deliverable / Order Panel when an Order exists */}
                {order && (() => {
                  const agreed = Number(order.agreedPrice || 0);

                  return (
                    <div className="rounded-xl border border-navy-200 dark:border-night-border bg-navy-50/70 dark:bg-night-surface p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-navy-700 dark:text-slate-300">
                          Assigned Freelancer:{' '}
                          <Link
                            to={`/freelancers/${order.freelancerId}`}
                            className="font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                          >
                            {order.freelancerName}
                          </Link>
                        </span>
                        <Badge variant={getStatusBadgeVariant(order.status)} size="sm">
                          Order: {order.status}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-navy-200/70 dark:border-night-border bg-white dark:bg-night-card p-3 text-xs">
                        <div>
                          <p className="text-navy-500 dark:text-night-muted">Agreed Project Amount</p>
                          <p className="font-semibold text-navy-900 dark:text-night-text">
                            {formatCurrency(agreed)}
                          </p>
                        </div>
                        <p className="text-[11px] text-navy-500 dark:text-night-muted">
                          Payments not processed in-app yet
                        </p>
                      </div>

                      {order.submission && (
                        <div className="rounded-lg border border-navy-200/70 dark:border-night-border bg-white dark:bg-night-card p-3.5 space-y-2">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-navy-800 dark:text-slate-200">
                            <FileCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            Submitted Deliverable ({formatDate(order.submission.submittedAt)})
                          </p>
                          <p className="text-sm text-navy-700 dark:text-slate-300">{order.submission.message}</p>
                          {order.submission.files?.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {order.submission.files.map((f, idx) => (
                                <Button
                                  key={`${f.fileName}_${idx}`}
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  leftIcon={<Download className="h-3.5 w-3.5" />}
                                  onClick={() => {
                                    if (f.url) {
                                      window.open(f.url, '_blank', 'noopener,noreferrer');
                                    } else {
                                      setDownloadNotice(
                                        `Download link for "${f.fileName}" is unavailable.`
                                      );
                                    }
                                  }}
                                >
                                  {f.fileName}
                                </Button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 dark:border-night-border pt-3.5 text-xs text-navy-600 dark:text-night-muted">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                      {formatDeadlineCountdown(task.deadline)}
                    </span>
                    <span>
                      {task.proposalCount} {task.proposalCount === 1 ? 'proposal' : 'proposals'}
                    </span>
                    {task.attachments?.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="h-3.5 w-3.5" />
                        {task.attachments.length} file(s)
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/tasks/${task.id}`}>
                      <Button variant="outline" size="sm">
                        View Details
                      </Button>
                    </Link>

                    {task.status === TASK_STATUSES.OPEN && (
                      <>
                        <Link to={`/client/proposals?taskId=${task.id}`}>
                          <Button variant="primary" size="sm">
                            Review Proposals
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCancelTask(task.id)}
                          leftIcon={<XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
                          className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        >
                          Cancel
                        </Button>
                      </>
                    )}

                    {order && order.status === TASK_STATUSES.SUBMITTED && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => handleMarkCompleted(order)}
                        leftIcon={<CheckCircle2 className="h-4 w-4" />}
                      >
                        Mark as Completed
                      </Button>
                    )}

                    {order && order.status === TASK_STATUSES.COMPLETED && !order.isReviewed && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => openReviewModal(order)}
                        leftIcon={<Star className="h-4 w-4" />}
                      >
                        Rate &amp; Review
                      </Button>
                    )}

                    {order && order.status === TASK_STATUSES.COMPLETED && order.isReviewed && (
                      <Badge variant="success" size="md">
                        ★ Reviewed {order.review ? `(${order.review.rating}/5)` : ''}
                      </Badge>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Rating & Review Modal */}
      <Modal
        isOpen={Boolean(reviewOrder)}
        onClose={() => !isSubmittingReview && setReviewOrder(null)}
        title="Rate & Review Freelancer"
        description={
          reviewOrder ? `${reviewOrder.freelancerName} — ${reviewOrder.taskTitle}` : undefined
        }
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          {reviewError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 p-3 text-sm text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{reviewError}</span>
            </div>
          )}

          <div className="space-y-2">
            <span className="block text-sm font-medium text-navy-800 dark:text-slate-200">
              Rating (1 to 5 Stars) <span className="text-rose-600 dark:text-rose-400">*</span>
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((starValue) => (
                <button
                  key={starValue}
                  type="button"
                  onClick={() => setRating(starValue)}
                  aria-label={`Rate ${starValue} out of 5 stars`}
                  className="touch-target inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-500/15 transition-colors"
                >
                  <Star
                    className={cn(
                      'h-7 w-7',
                      starValue <= rating
                        ? 'fill-amber-500 text-amber-500'
                        : 'text-navy-300 dark:text-slate-600'
                    )}
                  />
                </button>
              ))}
              <span className="ml-2 text-sm font-semibold text-navy-700 dark:text-slate-300">{rating} / 5</span>
            </div>
          </div>

          <div>
            <label
              htmlFor="review-comment"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Written Review <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <textarea
              id="review-comment"
              rows={4}
              value={reviewComment}
              onChange={(e) => {
                setReviewComment(e.target.value);
                if (reviewError) setReviewError('');
              }}
              placeholder="Share feedback on quality, communication, and timely delivery..."
              className="w-full rounded-lg border border-navy-300 dark:border-night-border bg-white dark:bg-night-surface px-3.5 py-2.5 text-base sm:text-sm text-navy-900 dark:text-night-text placeholder:text-navy-400 dark:placeholder:text-night-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmittingReview}
              onClick={() => setReviewOrder(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingReview}>
              Submit Review
            </Button>
          </div>
        </form>
      </Modal>

      {/* Download Prototype Notice */}
      <Modal
        isOpen={Boolean(downloadNotice)}
        onClose={() => setDownloadNotice('')}
        title="Deliverable Download (Prototype)"
        footer={
          <Button variant="primary" onClick={() => setDownloadNotice('')}>
            Close
          </Button>
        }
      >
        <p className="text-sm text-navy-600 dark:text-slate-300 leading-relaxed">{downloadNotice}</p>
      </Modal>
    </DashboardLayout>
  );
}
