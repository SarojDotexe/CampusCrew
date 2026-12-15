import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Eye, Lock, Search } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Badge, Button, EmptyState, Loader, Modal } from '../../components/common';
import AdminPagination from '../../components/admin/AdminPagination';
import { adminService } from '../../services/adminService';
import { formatCurrency, formatDate, getStatusBadgeVariant } from '../../utils/formatters';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [orderStatus, setOrderStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminService.listOrders({ page, limit: 15, orderStatus, search });
      setOrders(data.orders);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message || 'Unable to load orders.');
    } finally {
      setIsLoading(false);
    }
  }, [page, orderStatus, search]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleInspectOrder = async (orderId) => {
    setDetailModalOpen(true);
    setSelectedOrderDetail(null);
    setIsLoadingDetail(true);
    try {
      const detail = await adminService.getOrderDetails(orderId);
      setSelectedOrderDetail(detail);
    } catch (err) {
      setError(err.message || 'Unable to load order details.');
      setDetailModalOpen(false);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  return (
    <DashboardLayout
      title="Orders Oversight"
      subtitle="Read-only monitoring of active and completed marketplace orders"
    >
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs sm:text-sm text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-200">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
        <span>
          Order Management is strictly read-only. Agreed amounts and order lifecycles cannot be
          altered through the Admin Panel.
        </span>
      </div>

      {/* Filters */}
      <section className="card-surface p-4 sm:p-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400 dark:text-night-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by task title, user name/email, or order ID..."
            className="min-h-[44px] w-full rounded-lg border border-navy-300 bg-white pl-10 pr-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none dark:border-night-border dark:bg-night-surface dark:text-night-text dark:placeholder:text-night-muted"
          />
        </div>
        <select
          aria-label="Filter by order status"
          value={orderStatus}
          onChange={(e) => {
            setOrderStatus(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-lg border border-navy-300 bg-white px-3.5 py-2 text-sm text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text sm:w-52"
        >
          <option value="all">All Order Statuses</option>
          <option value="In Progress">In Progress</option>
          <option value="Submitted">Submitted</option>
          <option value="Completed">Completed</option>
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
        <Loader label="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No matching orders"
          description="No orders match the selected search or status filter."
        />
      ) : (
        <section className="card-surface p-4 sm:p-6 space-y-4">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-navy-200 dark:divide-night-border text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  <th className="pb-3 pr-4">Task & Participants</th>
                  <th className="pb-3 pr-4">Agreed Amount</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Created</th>
                  <th className="pb-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100 dark:divide-night-border">
                {orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3.5 pr-4">
                      <p className="font-semibold text-navy-900 dark:text-night-text">
                        {ord.taskTitle || `Order #${ord.id.slice(-6)}`}
                      </p>
                      <p className="text-xs text-navy-500 dark:text-night-muted">
                        Client: {ord.clientName || 'Client'} • Freelancer:{' '}
                        {ord.freelancerName || 'Freelancer'}
                      </p>
                    </td>
                    <td className="py-3.5 pr-4 font-semibold text-navy-900 dark:text-night-text whitespace-nowrap">
                      {formatCurrency(ord.agreedPrice)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <Badge variant={getStatusBadgeVariant(ord.orderStatus)} dot>
                        {ord.orderStatus}
                      </Badge>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-navy-500 dark:text-night-muted whitespace-nowrap">
                      {formatDate(ord.createdAt)}
                    </td>
                    <td className="py-3.5 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleInspectOrder(ord.id)}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                      >
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination pagination={pagination} onPageChange={setPage} />
        </section>
      )}

      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Order Inspection (Read-Only)"
        size="lg"
      >
        {isLoadingDetail ? (
          <Loader label="Loading order record..." />
        ) : selectedOrderDetail?.order ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-navy-50 dark:bg-night-surface p-4">
              <div>
                <p className="text-xs text-navy-500 dark:text-night-muted">Task</p>
                <p className="font-semibold text-navy-900 dark:text-night-text">
                  {selectedOrderDetail.order.taskTitle}
                </p>
              </div>
              <div>
                <p className="text-xs text-navy-500 dark:text-night-muted">Agreed Price</p>
                <p className="font-semibold text-navy-900 dark:text-night-text">
                  {formatCurrency(selectedOrderDetail.order.agreedPrice)}
                </p>
              </div>
              <div>
                <p className="text-xs text-navy-500 dark:text-night-muted">Client</p>
                <p className="font-medium text-navy-800 dark:text-slate-200">
                  {selectedOrderDetail.order.clientName}
                </p>
              </div>
              <div>
                <p className="text-xs text-navy-500 dark:text-night-muted">Freelancer</p>
                <p className="font-medium text-navy-800 dark:text-slate-200">
                  {selectedOrderDetail.order.freelancerName}
                </p>
              </div>
            </div>

            {selectedOrderDetail.order.deliveryMessage && (
              <div className="rounded-xl border border-navy-200 dark:border-night-border p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  Delivery Submission Note
                </p>
                <p className="mt-1 text-navy-800 dark:text-slate-200">
                  {selectedOrderDetail.order.deliveryMessage}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                Linked Reports ({(selectedOrderDetail.relatedReports?.orderReports?.length || 0) + (selectedOrderDetail.relatedReports?.reviewReports?.length || 0)})
              </p>
              {(selectedOrderDetail.relatedReports?.orderReports?.length || 0) === 0 &&
              (selectedOrderDetail.relatedReports?.reviewReports?.length || 0) === 0 ? (
                <p className="text-xs text-navy-500 dark:text-night-muted">
                  No complaints or reports linked to this order.
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedOrderDetail.relatedReports?.orderReports?.map((rep) => (
                    <li
                      key={rep._id}
                      className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-500/10"
                    >
                      <span className="font-semibold">Order Report ({rep.status}):</span>{' '}
                      {rep.reason}
                    </li>
                  ))}
                  {selectedOrderDetail.relatedReports?.reviewReports?.map((rep) => (
                    <li
                      key={rep._id}
                      className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-500/10"
                    >
                      <span className="font-semibold">Review Report ({rep.status}):</span>{' '}
                      {rep.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
