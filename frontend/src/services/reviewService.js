import api from './api';

export const reviewService = {
  async submitReview({ orderId, rating, comment }) {
    const { data } = await api.post('/reviews', {
      orderId,
      rating: Number(rating),
      comment: comment.trim(),
    });
    return data.review;
  },
};
