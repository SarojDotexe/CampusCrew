import { REVIEW_WINDOW_MS } from '../config/reviews.js';
import { Order } from '../models/Order.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { emitToUser } from '../socket/index.js';
import { AppError } from '../utils/AppError.js';
import { paiseToRupees } from '../utils/money.js';
import { toOrderDTO } from '../utils/orderDto.js';
import { reviewService } from './reviewService.js';

const ORDER_POPULATE = [
  { path: 'taskId', select: 'title category status isPhysicalRequired pickupPoint' },
  { path: 'clientId', select: 'name collegeName rating completedJobs profilePicture' },
  { path: 'freelancerId', select: 'name collegeName rating completedJobs profilePicture' },
];

function getRefId(ref) {
  return String(ref?._id || ref);
}

export const orderService = {
  async getMyOrders(userId, role) {
    const filter = role === 'freelancer' ? { freelancerId: userId } : { clientId: userId };

    const docs = await Order.find(filter)
      .populate(ORDER_POPULATE[0].path, ORDER_POPULATE[0].select)
      .populate(ORDER_POPULATE[1].path, ORDER_POPULATE[1].select)
      .populate(ORDER_POPULATE[2].path, ORDER_POPULATE[2].select)
      .sort({ createdAt: -1 });

    const baseOrders = docs.map(toOrderDTO);
    const orders = await reviewService.attachReviewSummariesToOrders(baseOrders, userId);

    const completedOrders = docs.filter((o) => o.orderStatus === 'Completed');
    const totalAgreedPaise = completedOrders.reduce((sum, o) => sum + o.agreedPrice, 0);
    const totalCommissionPaise = completedOrders.reduce((sum, o) => sum + o.platformCommission, 0);
    const totalEarningsPaise = completedOrders.reduce((sum, o) => sum + o.freelancerEarnings, 0);

    return {
      orders,
      summary: {
        paymentSupported: false,
        isEstimate: true,
        currency: 'INR',
        completedOrderCount: completedOrders.length,
        totalAgreedPaise,
        totalAgreed: paiseToRupees(totalAgreedPaise),
        totalEstimatedCommissionPaise: totalCommissionPaise,
        totalEstimatedCommission: paiseToRupees(totalCommissionPaise),
        totalEstimatedEarningsPaise: totalEarningsPaise,
        totalEstimatedEarnings: paiseToRupees(totalEarningsPaise),
      },
    };
  },

  async getOrderById(orderId, userId) {
    const order = await Order.findById(orderId)
      .populate(ORDER_POPULATE[0].path, ORDER_POPULATE[0].select)
      .populate(ORDER_POPULATE[1].path, ORDER_POPULATE[1].select)
      .populate(ORDER_POPULATE[2].path, ORDER_POPULATE[2].select);

    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    const dto = toOrderDTO(order);
    if (dto.clientId !== String(userId) && dto.freelancerId !== String(userId)) {
      throw new AppError('You do not have permission to view this order.', 403, 'FORBIDDEN');
    }

    const [enriched] = await reviewService.attachReviewSummariesToOrders([dto], userId);
    return enriched;
  },

  async submitWork(orderId, { deliveryMessage, submittedFiles }, freelancerId) {
    const existing = await Order.findById(orderId);
    if (!existing) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    if (getRefId(existing.freelancerId) !== String(freelancerId)) {
      throw new AppError('Only the assigned freelancer can submit completed work.', 403, 'FORBIDDEN');
    }

    if (existing.orderStatus !== 'In Progress') {
      throw new AppError(
        `Cannot submit work when order status is ${existing.orderStatus}.`,
        400,
        'INVALID_ORDER_TRANSITION'
      );
    }

    const updated = await Order.findOneAndUpdate(
      { _id: existing._id, orderStatus: 'In Progress' },
      {
        $set: {
          orderStatus: 'Submitted',
          deliveryMessage,
          submittedFiles,
        },
      },
      { new: true }
    );

    if (!updated) {
      throw new AppError('Order status changed concurrently. Please refresh.', 409, 'ORDER_CONFLICT');
    }

    await Task.findByIdAndUpdate(existing.taskId, { $set: { status: 'Submitted' } });

    await updated.populate(ORDER_POPULATE[0].path, ORDER_POPULATE[0].select);
    await updated.populate(ORDER_POPULATE[1].path, ORDER_POPULATE[1].select);
    await updated.populate(ORDER_POPULATE[2].path, ORDER_POPULATE[2].select);

    return toOrderDTO(updated);
  },

  async completeOrder(orderId, clientId) {
    const existing = await Order.findById(orderId);
    if (!existing) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    if (getRefId(existing.clientId) !== String(clientId)) {
      throw new AppError('Only the order client can mark this order completed.', 403, 'FORBIDDEN');
    }

    if (existing.orderStatus !== 'Submitted') {
      throw new AppError(
        'Freelancer must submit work before the order can be marked Completed.',
        400,
        'INVALID_ORDER_TRANSITION'
      );
    }

    // Atomic status check guarantees completedJobs can never be double-incremented
    const now = new Date();
    const reviewWindowExpiresAt = new Date(now.getTime() + REVIEW_WINDOW_MS);

    const completed = await Order.findOneAndUpdate(
      { _id: existing._id, orderStatus: 'Submitted' },
      {
        $set: {
          orderStatus: 'Completed',
          completedAt: now,
          reviewWindowExpiresAt,
        },
      },
      { new: true }
    );

    if (!completed) {
      throw new AppError('Order was already completed.', 409, 'ORDER_ALREADY_COMPLETED');
    }

    await Task.findByIdAndUpdate(existing.taskId, { $set: { status: 'Completed' } });
    await Promise.all([
      User.findByIdAndUpdate(existing.freelancerId, { $inc: { completedJobs: 1 } }),
      User.findByIdAndUpdate(existing.clientId, { $inc: { completedJobs: 1 } }),
    ]);

    await completed.populate(ORDER_POPULATE[0].path, ORDER_POPULATE[0].select);
    await completed.populate(ORDER_POPULATE[1].path, ORDER_POPULATE[1].select);
    await completed.populate(ORDER_POPULATE[2].path, ORDER_POPULATE[2].select);

    const dto = toOrderDTO(completed);
    emitToUser(getRefId(existing.freelancerId), 'order:completed', {
      orderId: dto.id,
      taskId: dto.taskId,
      taskTitle: dto.taskTitle,
      reviewWindowExpiresAt: reviewWindowExpiresAt.toISOString(),
    });

    return dto;
  },
};
