import api from './api';
import { uploadService } from './uploadService';

export const orderService = {
  async getMyOrdersWithSummary() {
    const { data } = await api.get('/orders/my');
    return {
      orders: data.orders || [],
      summary: data.summary || null,
    };
  },

  async getOrdersForFreelancer() {
    const { orders } = await this.getMyOrdersWithSummary();
    return orders;
  },

  async getOrdersForClient() {
    const { orders } = await this.getMyOrdersWithSummary();
    return orders;
  },

  async submitWork(orderId, { message, files = [] }) {
    const uploadedFiles = await uploadService.uploadFiles(files, 'deliverables');
    const { data } = await api.patch(`/orders/${orderId}/submit`, {
      deliveryMessage: message.trim(),
      submittedFiles: uploadedFiles,
    });
    return data.order;
  },

  async markOrderCompleted(orderId) {
    const { data } = await api.patch(`/orders/${orderId}/complete`);
    return data.order;
  },
};
