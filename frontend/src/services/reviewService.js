import api from './api';

export const reviewService = {
  async submitReview({ orderId, categoryRatings, tags = [], comment = '', privateFeedback }) {
    const payload = {
      orderId,
      categoryRatings,
      tags,
      comment: typeof comment === 'string' ? comment.trim() : '',
    };
    if (privateFeedback && (privateFeedback.reason || privateFeedback.note?.trim())) {
      payload.privateFeedback = {
        reason: privateFeedback.reason || '',
        note: (privateFeedback.note || '').trim(),
      };
    }

    const { data } = await api.post('/reviews', payload);
    return data;
  },

  async editReview(reviewId, { categoryRatings, tags, comment, privateFeedback }) {
    const payload = {};
    if (categoryRatings !== undefined) payload.categoryRatings = categoryRatings;
    if (tags !== undefined) payload.tags = tags;
    if (comment !== undefined) payload.comment = typeof comment === 'string' ? comment.trim() : '';
    if (privateFeedback && (privateFeedback.reason || privateFeedback.note?.trim())) {
      payload.privateFeedback = {
        reason: privateFeedback.reason || '',
        note: (privateFeedback.note || '').trim(),
      };
    }

    const { data } = await api.patch(`/reviews/${reviewId}`, payload);
    return data.review;
  },

  async getPendingReviews() {
    const { data } = await api.get('/reviews/pending');
    return data.pendingReviews || [];
  },

  async getOrderReviewStatus(orderId) {
    const { data } = await api.get(`/reviews/order/${orderId}`);
    return data.summary;
  },

  async getUserReviews(userId, { page = 1, limit = 10, star, withComment, sort = 'recent' } = {}) {
    const params = { page, limit, sort };
    if (star) params.star = star;
    if (withComment) params.withComment = 'true';

    const { data } = await api.get(`/reviews/user/${userId}`, { params });
    return {
      reviews: data.reviews || [],
      stats: data.stats || {
        average: 0,
        count: 0,
        distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        categoryAverages: {},
        topTags: [],
      },
      pagination: data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 },
    };
  },

  async reportReview(reviewId, { reason, details = '' }) {
    const { data } = await api.post(`/reviews/${reviewId}/report`, {
      reason,
      details: details.trim(),
    });
    return data.report;
  },
};
