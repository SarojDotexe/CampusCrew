import { proposalService } from '../services/proposalService.js';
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
  const result = await proposalService.acceptProposal(req.params.id, req.user.id);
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
