import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Compass,
  FileCheck2,
  MessageSquare,
  Star,
  UploadCloud,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, EmptyState, Loader, Modal } from '../../components/common';
import { FileUpload } from '../../components/forms';
import {
  OrderReviewSection,
  PickupPointCard,
  ReportReviewModal,
  ReviewModal,
} from '../../components/marketplace';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { orderService } from '../../services/orderService';
import { reviewService } from '../../services/reviewService';
import { TASK_STATUSES } from '../../utils/constants';
import { formatCurrency, formatDate, getStatusBadgeVariant } from '../../utils/formatters';
import { cn } from '../../utils/cn';

/**
 * Freelancer Active & Completed Projects view with Work Submission & two-way Review modals.
 */
export default function FreelancerProjectsPage({ defaultTab = 'active' }) {
  const { user } = useAuth();
  const { refreshNotifications } = useRealtime();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState(() =>
    searchParams.get('tab') === 'completed' ? 'completed' : defaultTab
  );
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [submitModalOrder, setSubmitModalOrder] = useState(null);
  const [deliveryMessage, setDeliveryMessage] = useState('');
  const [deliveryFiles, setDeliveryFiles] = useState([]);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successBanner, setSuccessBanner] = useState('');

  // Two-way Review state
  const [reviewOrder, setReviewOrder] = useState(null);
  const [editingReview, setEditingReview] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Report review state
  const [reportingReview, setReportingReview] = useState(null);
  const [reportError, setReportError] = useState('');
  const [reportSuccess, setReportSuccess] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  useEffect(() => {
    const queryTab = searchParams.get('tab');
    if (queryTab === 'completed' || queryTab === 'active') {
      setTab(queryTab);
    } else {
      setTab(defaultTab);
    }
  }, [defaultTab, searchParams]);

  const loadOrders = async () => {
    setIsLoading(true);
    try {
      const list = await orderService.getOrdersForFreelancer(user.id);
      setOrders(list);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  // Auto-open review modal when linked via ?reviewOrderId=
  useEffect(() => {
    const targetOrderId = searchParams.get('reviewOrderId');
    if (!targetOrderId || orders.length === 0) return;
    const match = orders.find((o) => o.id === targetOrderId);
    if (match?.status === TASK_STATUSES.COMPLETED) {
      setTab('completed');
      if (match.reviewSummary?.canReview) {
        setReviewOrder(match);
        setEditingReview(null);
        setReviewError('');
      }
      searchParams.delete('reviewOrderId');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, searchParams]);

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === TASK_STATUSES.IN_PROGRESS || o.status === TASK_STATUSES.SUBMITTED
      ),
    [orders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === TASK_STATUSES.COMPLETED),
    [orders]
  );

  const visibleOrders = tab === 'completed' ? completedOrders : activeOrders;

  const openSubmitModal = (order) => {
    setSubmitModalOrder(order);
    setDeliveryMessage('');
    setDeliveryFiles([]);
    setFormError('');
  };

  const handleSubmitWork = async (e) => {
    e.preventDefault();
    if (!deliveryMessage.trim() || deliveryMessage.trim().length < 10) {
      setFormError('Please enter a delivery note of at least 10 characters.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    try {
      await orderService.submitWork(
        submitModalOrder.id,
        { message: deliveryMessage, files: deliveryFiles },
        user
      );
      await loadOrders();
      setSuccessBanner(
        `Work submitted for "${submitModalOrder.taskTitle}". Awaiting client approval.`
      );
      setSubmitModalOrder(null);
    } catch (err) {
      setFormError(err.message || 'Unable to submit work.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitReview = async (payload) => {
    if (!reviewOrder) return;
    setIsSubmittingReview(true);
    setReviewError('');
    try {
      if (editingReview) {
        await reviewService.editReview(editingReview.id, payload);
        setSuccessBanner(`Updated your sealed review for ${reviewOrder.clientName}.`);
      } else {
        const res = await reviewService.submitReview({
          orderId: reviewOrder.id,
          ...payload,
        });
        setSuccessBanner(
          res.publishedImmediately
            ? `Review submitted and published! Both you and ${reviewOrder.clientName} can now view each other's reviews.`
            : `Review submitted (${Number(res.review?.overallRating || 0).toFixed(1)}/5 ★) for ${reviewOrder.clientName}. It stays private until they review or 7 days pass.`
        );
      }
      await Promise.all([loadOrders(), refreshNotifications()]);
      setReviewOrder(null);
      setEditingReview(null);
    } catch (err) {
      setReviewError(err.message || 'Unable to submit review.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleSubmitReport = async (payload) => {
    if (!reportingReview) return;
    setIsSubmittingReport(true);
    setReportError('');
    try {
      await reviewService.reportReview(reportingReview.id, payload);
      setReportSuccess('Report submitted. Thank you for helping keep Prackxy safe and fair.');
    } catch (err) {
      setReportError(err.message || 'Could not submit report.');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  return (
    <DashboardLayout
      title={tab === 'completed' ? 'Completed Projects' : 'Active Projects'}
      subtitle="Deliver work, share files, and track client reviews"
      action={
        <Link to="/freelancer/messages">
          <Button variant="outline" size="sm" leftIcon={<MessageSquare className="h-4 w-4" />}>
            Messages
          </Button>
        </Link>
      }
    >
      {successBanner && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner('')}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tab Switcher */}
      <div className="card-surface p-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={cn(
            'min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-medium transition-colors',
            tab === 'active'
              ? 'bg-navy-900 dark:bg-brand-600 text-white'
              : 'bg-navy-100 dark:bg-night-surface text-navy-700 dark:text-slate-300 hover:bg-navy-200 dark:hover:bg-night-hover'
          )}
        >
          Active ({activeOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('completed')}
          className={cn(
            'min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-medium transition-colors',
            tab === 'completed'
              ? 'bg-navy-900 dark:bg-brand-600 text-white'
              : 'bg-navy-100 dark:bg-night-surface text-navy-700 dark:text-slate-300 hover:bg-navy-200 dark:hover:bg-night-hover'
          )}
        >
          Completed ({completedOrders.length})
        </button>
      </div>

      {isLoading ? (
        <Loader label="Loading your projects..." />
      ) : visibleOrders.length === 0 ? (
        <EmptyState
          title={
            tab === 'completed' ? 'No completed projects yet' : 'No active projects right now'
          }
          description="Submit proposals to open tasks; once a client accepts, your project appears here."
          action={
            <Link to="/freelancer/explore">
              <Button variant="primary" leftIcon={<Compass className="h-4 w-4" />}>
                Browse Open Tasks
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {visibleOrders.map((order) => (
            <article key={order.id} className="card-surface p-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={getStatusBadgeVariant(order.status)} dot>
                      {order.status}
                    </Badge>
                    {order.category && (
                      <Badge variant="default" size="sm">
                        {order.category}
                      </Badge>
                    )}
                    <Badge variant={order.isPhysicalRequired ? 'warning' : 'info'} size="sm">
                      {order.isPhysicalRequired ? 'Physical Task' : 'Online Task'}
                    </Badge>
                  </div>
                  <h2 className="text-base sm:text-lg font-semibold text-navy-900 dark:text-night-text">
                    {order.taskTitle}
                  </h2>
                  <p className="text-xs text-navy-500 dark:text-night-muted">
                    Client: <span className="font-medium text-navy-700 dark:text-slate-300">{order.clientName}</span> •
                    Started {formatDate(order.createdAt)}
                  </p>
                </div>

                <div className="shrink-0 rounded-xl bg-navy-50 dark:bg-night-surface px-4 py-2.5 text-left sm:text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                    Agreed Price
                  </p>
                  <p className="text-lg font-bold text-navy-900 dark:text-night-text">
                    {formatCurrency(order.agreedPrice)}
                  </p>
                </div>
              </div>

              {(() => {
                const agreed = Number(order.agreedPrice || 0);
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-200/80 dark:border-night-border bg-navy-50/50 dark:bg-night-surface p-3 text-xs">
                    <div>
                      <p className="text-navy-500 dark:text-night-muted">Your Earnings</p>
                      <p className="font-semibold text-emerald-700 dark:text-emerald-400">{formatCurrency(agreed)}</p>
                    </div>
                    <p className="text-[11px] text-navy-500 dark:text-night-muted">
                      Expected earnings (full agreed amount) &bull; Payments not processed in-app yet
                    </p>
                  </div>
                );
              })()}

              {order.isPhysicalRequired && order.pickupPoint && (
                <PickupPointCard
                  isPhysicalRequired={order.isPhysicalRequired}
                  pickupPoint={order.pickupPoint}
                />
              )}

              {order.submission && (
                <div className="rounded-xl border border-navy-200 dark:border-night-border bg-navy-50/70 dark:bg-night-surface p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-navy-700 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <FileCheck2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                      Your Submitted Deliverable
                    </span>
                    <span className="text-navy-500 dark:text-night-muted">
                      {formatDate(order.submission.submittedAt)}
                    </span>
                  </div>
                  <p className="text-sm text-navy-700 dark:text-slate-300">{order.submission.message}</p>
                  {order.submission.files?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {order.submission.files.map((f, i) =>
                        f.url ? (
                          <a
                            key={`${f.fileName}_${i}`}
                            href={f.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center rounded-full border border-navy-200 dark:border-night-border bg-white dark:bg-night-card px-2.5 py-0.5 text-xs font-medium text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-night-hover"
                          >
                            {f.fileName} ({f.fileSize})
                          </a>
                        ) : (
                          <Badge key={`${f.fileName}_${i}`} variant="default" size="sm">
                            {f.fileName} ({f.fileSize})
                          </Badge>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}

              {order.status === TASK_STATUSES.COMPLETED && (
                <OrderReviewSection
                  order={order}
                  counterpartName={order.clientName}
                  onOpenReview={(o) => {
                    setReviewOrder(o);
                    setEditingReview(null);
                    setReviewError('');
                  }}
                  onEditReview={(o, rev) => {
                    setReviewOrder(o);
                    setEditingReview(rev);
                    setReviewError('');
                  }}
                  onReportReview={(rev) => {
                    setReportingReview(rev);
                    setReportError('');
                    setReportSuccess('');
                  }}
                />
              )}

              <div className="flex flex-col gap-2.5 border-t border-navy-100 dark:border-night-border pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs text-navy-500 dark:text-night-muted">
                  <Clock className="h-3.5 w-3.5" />
                  Delivery target: {order.deliveryDays} days
                </span>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Link to="/freelancer/messages">
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<MessageSquare className="h-4 w-4" />}
                      className="w-full sm:w-auto"
                    >
                      Message Client
                    </Button>
                  </Link>

                  {order.status === TASK_STATUSES.COMPLETED && order.reviewSummary?.canReview && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setReviewOrder(order);
                        setEditingReview(null);
                        setReviewError('');
                      }}
                      leftIcon={<Star className="h-4 w-4" />}
                      className="w-full sm:w-auto"
                    >
                      Rate Client
                    </Button>
                  )}

                  {order.status === TASK_STATUSES.IN_PROGRESS && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => openSubmitModal(order)}
                      leftIcon={<UploadCloud className="h-4 w-4" />}
                      className="w-full sm:w-auto"
                    >
                      Submit Completed Work
                    </Button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Work Submission Modal */}
      <Modal
        isOpen={Boolean(submitModalOrder)}
        onClose={() => !isSubmitting && setSubmitModalOrder(null)}
        title="Submit Completed Work"
        description={submitModalOrder?.taskTitle}
        size="lg"
      >
        <form onSubmit={handleSubmitWork} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 p-3 text-sm text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="delivery-message"
              className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
            >
              Delivery Message <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <textarea
              id="delivery-message"
              rows={4}
              value={deliveryMessage}
              onChange={(e) => {
                setDeliveryMessage(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Summarize what you completed, include links or handover notes for the client..."
              className="w-full rounded-lg border border-navy-300 dark:border-night-border bg-white dark:bg-night-surface px-3.5 py-2.5 text-base sm:text-sm text-navy-900 dark:text-night-text placeholder:text-navy-400 dark:placeholder:text-night-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <FileUpload
            label="Completed Deliverables"
            helperText="Upload final PDFs, ZIPs, slides, or photos of handwritten sheets / drawings."
            files={deliveryFiles}
            onChange={setDeliveryFiles}
          />

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setSubmitModalOrder(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              leftIcon={<UploadCloud className="h-4 w-4" />}
            >
              Submit Work
            </Button>
          </div>
        </form>
      </Modal>

      <ReviewModal
        isOpen={Boolean(reviewOrder)}
        onClose={() => {
          if (!isSubmittingReview) {
            setReviewOrder(null);
            setEditingReview(null);
          }
        }}
        onSubmit={handleSubmitReview}
        mode="freelancer"
        counterpartName={reviewOrder?.clientName}
        taskTitle={reviewOrder?.taskTitle}
        counterpartReviewed={Boolean(reviewOrder?.reviewSummary?.counterpartReviewed)}
        initialReview={editingReview}
        isSubmitting={isSubmittingReview}
        submitError={reviewError}
      />

      <ReportReviewModal
        isOpen={Boolean(reportingReview)}
        onClose={() => !isSubmittingReport && setReportingReview(null)}
        onSubmit={handleSubmitReport}
        review={reportingReview}
        isSubmitting={isSubmittingReport}
        error={reportError}
        successMessage={reportSuccess}
      />
    </DashboardLayout>
  );
}
