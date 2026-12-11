import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { PickupPointCard } from '../../components/marketplace';
import { useAuth } from '../../hooks/useAuth';
import { orderService } from '../../services/orderService';
import { TASK_STATUSES } from '../../utils/constants';
import { formatCurrency, formatDate, getStatusBadgeVariant } from '../../utils/formatters';
import { cn } from '../../utils/cn';

/**
 * Freelancer Active & Completed Projects view with Work Submission modal.
 */
export default function FreelancerProjectsPage({ defaultTab = 'active' }) {
  const { user } = useAuth();
  const [tab, setTab] = useState(defaultTab);
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [submitModalOrder, setSubmitModalOrder] = useState(null);
  const [deliveryMessage, setDeliveryMessage] = useState('');
  const [deliveryFiles, setDeliveryFiles] = useState([]);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successBanner, setSuccessBanner] = useState('');

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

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
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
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
              ? 'bg-navy-900 text-white'
              : 'bg-navy-100 text-navy-700 hover:bg-navy-200'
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
              ? 'bg-navy-900 text-white'
              : 'bg-navy-100 text-navy-700 hover:bg-navy-200'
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
                  <h2 className="text-base sm:text-lg font-semibold text-navy-900">
                    {order.taskTitle}
                  </h2>
                  <p className="text-xs text-navy-500">
                    Client: <span className="font-medium text-navy-700">{order.clientName}</span> •
                    Started {formatDate(order.createdAt)}
                  </p>
                </div>

                <div className="shrink-0 rounded-xl bg-navy-50 px-4 py-2.5 text-left sm:text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
                    Agreed Price
                  </p>
                  <p className="text-lg font-bold text-navy-900">
                    {formatCurrency(order.agreedPrice)}
                  </p>
                </div>
              </div>

              {(() => {
                const agreed = Number(order.agreedPrice || 0);
                const estFee =
                  order.platformCommission ?? Number((agreed * 0.05).toFixed(2));
                const estNet =
                  order.freelancerEarnings ?? Number((agreed - estFee).toFixed(2));
                return (
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-navy-200/80 bg-navy-50/50 p-3 text-xs sm:grid-cols-3">
                    <div>
                      <p className="text-navy-500">Agreed Price</p>
                      <p className="font-semibold text-navy-900">{formatCurrency(agreed)}</p>
                    </div>
                    <div>
                      <p className="text-navy-500">Est. 5% Platform Fee</p>
                      <p className="font-semibold text-navy-900">-{formatCurrency(estFee)}</p>
                    </div>
                    <div>
                      <p className="text-navy-500">Est. Net Earnings</p>
                      <p className="font-semibold text-emerald-700">{formatCurrency(estNet)}</p>
                    </div>
                    <p className="sm:col-span-3 text-[11px] text-navy-500">
                      Estimate &bull; Payments not active ({order.paymentStatus || 'NOT_REQUIRED'})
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
                <div className="rounded-xl border border-navy-200 bg-navy-50/70 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-navy-700">
                    <span className="inline-flex items-center gap-1.5">
                      <FileCheck2 className="h-4 w-4 text-brand-600" />
                      Your Submitted Deliverable
                    </span>
                    <span className="text-navy-500">
                      {formatDate(order.submission.submittedAt)}
                    </span>
                  </div>
                  <p className="text-sm text-navy-700">{order.submission.message}</p>
                  {order.submission.files?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {order.submission.files.map((f, i) =>
                        f.url ? (
                          <a
                            key={`${f.fileName}_${i}`}
                            href={f.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center rounded-full border border-navy-200 bg-white px-2.5 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-50"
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

              {order.review && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                    <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                    Client Rated {order.review.rating}/5
                  </div>
                  <p className="text-sm text-navy-700">{order.review.comment}</p>
                </div>
              )}

              <div className="flex flex-col gap-2.5 border-t border-navy-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs text-navy-500">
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
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="delivery-message"
              className="mb-1.5 block text-sm font-medium text-navy-800"
            >
              Delivery Message <span className="text-rose-600">*</span>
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
              className="w-full rounded-lg border border-navy-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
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
    </DashboardLayout>
  );
}
