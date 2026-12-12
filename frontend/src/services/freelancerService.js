import api from './api';

export const freelancerService = {
  async getFeaturedFreelancers() {
    const { data } = await api.get('/freelancers');
    return data.freelancers || [];
  },

  async getFreelancerProfile(freelancerId) {
    const { data } = await api.get(`/freelancers/${freelancerId}`);
    return {
      freelancer: data.freelancer,
      reviews: data.reviews || [],
    };
  },

  async getPublicUserProfile(userId) {
    const { data } = await api.get(`/freelancers/users/${userId}`);
    return {
      user: data.user,
      reviews: data.reviews || [],
    };
  },
};
