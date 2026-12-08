import { getDb, saveDb } from './mockDb';

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Review service enforcing:
 * - Only clients with Completed orders can submit a review
 * - Maximum one review per order
 * - Automatically recalculates freelancer average rating
 */
export const reviewService = {
  async submitReview({ orderId, rating, comment }, currentUser) {
    await delay(280);
    const db = getDb();

    const orderIdx = db.orders.findIndex((o) => o.id === orderId);
    if (orderIdx === -1) throw new Error('Order not found.');
    const order = db.orders[orderIdx];

    if (order.clientId !== currentUser?.id) {
      throw new Error('Only the order client can submit a review.');
    }
    if (order.status !== 'Completed') {
      throw new Error('Order must be marked Completed before leaving a review.');
    }
    if (order.isReviewed || db.reviews.some((r) => r.orderId === orderId)) {
      throw new Error('You have already reviewed this order.');
    }

    const numericRating = Math.min(5, Math.max(1, Number(rating) || 5));
    const newReview = {
      id: `rev_${Date.now()}`,
      orderId: order.id,
      taskId: order.taskId,
      taskTitle: order.taskTitle,
      clientId: currentUser.id,
      clientName: currentUser.fullName,
      clientCollege: currentUser.college || 'Student Client',
      freelancerId: order.freelancerId,
      rating: numericRating,
      comment: comment.trim(),
      createdAt: new Date().toISOString(),
    };

    const nextReviews = [newReview, ...db.reviews];
    const nextOrders = [...db.orders];
    nextOrders[orderIdx] = { ...order, isReviewed: true };

    // Recalculate freelancer average rating from all reviews
    const freelancerReviews = nextReviews.filter((r) => r.freelancerId === order.freelancerId);
    const totalStars = freelancerReviews.reduce((sum, r) => sum + Number(r.rating), 0);
    const avg = freelancerReviews.length
      ? Number((totalStars / freelancerReviews.length).toFixed(1))
      : 0;

    const nextUsers = db.users.map((u) => {
      if (u.id !== order.freelancerId) return u;
      return {
        ...u,
        ratingAvg: avg,
        ratingCount: freelancerReviews.length,
      };
    });

    saveDb({
      ...db,
      reviews: nextReviews,
      orders: nextOrders,
      users: nextUsers,
    });

    return newReview;
  },
};
