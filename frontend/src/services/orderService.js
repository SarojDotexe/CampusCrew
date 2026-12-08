import { TASK_STATUSES } from '../utils/constants';
import { getDb, saveDb } from './mockDb';

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Order & Work Submission service enforcing:
 * - Only assigned freelancer can submit work
 * - Only order client can mark order Completed
 */
export const orderService = {
  async getOrdersForFreelancer(freelancerId) {
    await delay(150);
    const db = getDb();
    return db.orders
      .filter((o) => o.freelancerId === freelancerId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((order) => {
        const review = db.reviews.find((r) => r.orderId === order.id) || null;
        return { ...order, review };
      });
  },

  async getOrdersForClient(clientId) {
    await delay(150);
    const db = getDb();
    return db.orders
      .filter((o) => o.clientId === clientId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((order) => {
        const review = db.reviews.find((r) => r.orderId === order.id) || null;
        return { ...order, review };
      });
  },

  async submitWork(orderId, { message, files = [] }, currentUser) {
    await delay(300);
    const db = getDb();
    const orderIdx = db.orders.findIndex((o) => o.id === orderId);
    if (orderIdx === -1) throw new Error('Order not found.');

    const order = db.orders[orderIdx];
    if (order.freelancerId !== currentUser?.id) {
      throw new Error('Only the assigned freelancer can submit completed work.');
    }
    if (order.status === 'Completed') {
      throw new Error('This order is already completed.');
    }

    const now = new Date().toISOString();
    const updatedOrder = {
      ...order,
      status: TASK_STATUSES.SUBMITTED,
      submission: {
        message: message.trim(),
        files: files.map((f) => ({
          fileName: f.fileName,
          fileSize: f.fileSize,
          mimeType: f.mimeType || '',
        })),
        submittedAt: now,
      },
    };

    const nextOrders = [...db.orders];
    nextOrders[orderIdx] = updatedOrder;

    const nextTasks = db.tasks.map((t) =>
      t.id === order.taskId ? { ...t, status: TASK_STATUSES.SUBMITTED } : t
    );

    saveDb({ ...db, orders: nextOrders, tasks: nextTasks });
    return updatedOrder;
  },

  async markOrderCompleted(orderId, currentUser) {
    await delay(280);
    const db = getDb();
    const orderIdx = db.orders.findIndex((o) => o.id === orderId);
    if (orderIdx === -1) throw new Error('Order not found.');

    const order = db.orders[orderIdx];
    if (order.clientId !== currentUser?.id) {
      throw new Error('Only the task client can mark an order completed.');
    }
    if (order.status === TASK_STATUSES.COMPLETED) {
      return order;
    }

    const now = new Date().toISOString();
    const updatedOrder = {
      ...order,
      status: TASK_STATUSES.COMPLETED,
      completedAt: now,
    };

    const nextOrders = [...db.orders];
    nextOrders[orderIdx] = updatedOrder;

    const nextTasks = db.tasks.map((t) =>
      t.id === order.taskId ? { ...t, status: TASK_STATUSES.COMPLETED } : t
    );

    const nextUsers = db.users.map((u) =>
      u.id === order.freelancerId
        ? { ...u, completedProjects: (u.completedProjects || 0) + 1 }
        : u
    );

    saveDb({
      ...db,
      orders: nextOrders,
      tasks: nextTasks,
      users: nextUsers,
    });

    return updatedOrder;
  },
};
