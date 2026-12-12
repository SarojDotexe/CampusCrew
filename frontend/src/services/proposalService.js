import api from './api';

export const proposalService = {
  async getByFreelancerAndTask(_freelancerId, taskId) {
    const { data } = await api.get('/proposals/my');
    const list = data.proposals || [];
    return list.find((p) => p.taskId === taskId) || null;
  },

  async submitProposal({ taskId, proposedPrice, deliveryDays, coverMessage }) {
    const { data } = await api.post('/proposals', {
      taskId,
      proposedPrice: Number(proposedPrice),
      estimatedDelivery: Number(deliveryDays),
      coverMessage: coverMessage.trim(),
    });
    return data.proposal;
  },

  async getProposalsByFreelancer() {
    const { data } = await api.get('/proposals/my');
    return data.proposals || [];
  },

  async getProposalsForClient() {
    const { data } = await api.get('/proposals/client');
    return data.proposals || [];
  },

  async acceptProposal(proposalId, agreedPrice) {
    const body =
      agreedPrice !== undefined && agreedPrice !== null && agreedPrice !== ''
        ? { agreedPrice: Number(agreedPrice) }
        : {};
    const { data } = await api.patch(`/proposals/${proposalId}/accept`, body);
    return data;
  },

  async confirmAgreement(proposalId) {
    const { data } = await api.patch(`/proposals/${proposalId}/confirm-agreement`);
    return data;
  },

  async declineAgreement(proposalId) {
    const { data } = await api.patch(`/proposals/${proposalId}/decline-agreement`);
    return data;
  },

  async rejectProposal(proposalId) {
    const { data } = await api.patch(`/proposals/${proposalId}/reject`);
    return data.proposal;
  },

  async markProposalsSeen() {
    const { data } = await api.patch('/proposals/seen');
    return data;
  },
};
