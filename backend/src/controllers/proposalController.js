import { proposalService } from '../services/proposalService.js';
import { emitToUser } from '../socket/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const submitProposal = asyncHandler(async (req, res) => {
  const proposal = await proposalService.submitProposal(req.body, req.user.id);
  res.status(201).json({
    success: true,
    proposal,
  });
});

export const getMyProposals = asyncHandler(async (req, res) => {
  const proposals = await proposalService.getMyProposals(req.user.id);
  res.status(200).json({
    success: true,
    proposals,
  });
});

export const getClientProposals = asyncHandler(async (req, res) => {
  const proposals = await proposalService.getProposalsForClient(req.user.id);
  res.status(200).json({
    success: true,
    proposals,
  });
});

export const getTaskProposals = asyncHandler(async (req, res) => {
  const proposals = await proposalService.getProposalsByTask(req.params.taskId, req.user.id);
  res.status(200).json({
    success: true,
    proposals,
  });
});

export const acceptProposal = asyncHandler(async (req, res) => {
  const result = await proposalService.acceptProposal(req.params.id, req.user.id, req.body);

  const freelancerId = result.proposal?.freelancerId || result.order?.freelancerId;
  if (freelancerId) {
    if (result.requiresFreelancerConfirmation) {
      emitToUser(freelancerId, 'proposal:confirmation_requested', {
        proposal: result.proposal,
        conversationId: result.conversationId,
      });
    } else {
      emitToUser(freelancerId, 'proposal:accepted', {
        proposal: result.proposal,
        order: result.order,
        conversationId: result.conversationId,
      });
      if (result.welcomeMessage) {
        emitToUser(freelancerId, 'message:new', {
          message: result.welcomeMessage,
          conversationId: result.conversationId,
        });
      }
    }
  }

  res.status(200).json({
    success: true,
    requiresFreelancerConfirmation: Boolean(result.requiresFreelancerConfirmation),
    proposal: result.proposal,
    order: result.order,
    conversationId: result.conversationId,
  });
});

export const confirmAgreement = asyncHandler(async (req, res) => {
  const result = await proposalService.confirmAgreement(req.params.id, req.user.id);

  const clientId = result.order?.clientId;
  const freelancerId = result.order?.freelancerId;
  const payload = {
    proposal: result.proposal,
    order: result.order,
    conversationId: result.conversationId,
  };

  if (clientId) {
    emitToUser(clientId, 'agreement:confirmed', payload);
    if (result.welcomeMessage) {
      emitToUser(clientId, 'message:new', {
        message: result.welcomeMessage,
        conversationId: result.conversationId,
      });
    }
  }
  if (freelancerId) {
    emitToUser(freelancerId, 'agreement:confirmed', payload);
    if (result.welcomeMessage) {
      emitToUser(freelancerId, 'message:new', {
        message: result.welcomeMessage,
        conversationId: result.conversationId,
      });
    }
  }

  res.status(200).json({
    success: true,
    proposal: result.proposal,
    order: result.order,
    conversationId: result.conversationId,
  });
});

export const declineAgreement = asyncHandler(async (req, res) => {
  const result = await proposalService.declineAgreement(req.params.id, req.user.id);

  if (result.clientId) {
    emitToUser(result.clientId, 'agreement:declined', {
      proposal: result.proposal,
    });
  }

  res.status(200).json({
    success: true,
    proposal: result.proposal,
  });
});

export const markProposalsSeen = asyncHandler(async (req, res) => {
  const result = await proposalService.markAcceptedProposalsSeen(req.user.id);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const rejectProposal = asyncHandler(async (req, res) => {
  const proposal = await proposalService.rejectProposal(req.params.id, req.user.id);
  res.status(200).json({
    success: true,
    proposal,
  });
});
