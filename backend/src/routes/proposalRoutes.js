import { Router } from 'express';
import {
  acceptProposal,
  confirmAgreement,
  declineAgreement,
  getClientProposals,
  getMyProposals,
  getTaskProposals,
  markProposalsSeen,
  rejectProposal,
  submitProposal,
} from '../controllers/proposalController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  acceptProposalBodySchema,
  createProposalSchema,
  proposalIdParamSchema,
  proposalTaskParamSchema,
} from '../validators/proposalValidators.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireRole('freelancer'),
  validate({ body: createProposalSchema }),
  submitProposal
);

router.get('/my', requireAuth, requireRole('freelancer'), getMyProposals);
router.patch('/seen', requireAuth, requireRole('freelancer'), markProposalsSeen);
router.get('/client', requireAuth, requireRole('client'), getClientProposals);

router.get(
  '/task/:taskId',
  requireAuth,
  requireRole('client'),
  validate({ params: proposalTaskParamSchema }),
  getTaskProposals
);

router.patch(
  '/:id/accept',
  requireAuth,
  requireRole('client'),
  validate({ params: proposalIdParamSchema, body: acceptProposalBodySchema }),
  acceptProposal
);

router.patch(
  '/:id/confirm-agreement',
  requireAuth,
  requireRole('freelancer'),
  validate({ params: proposalIdParamSchema }),
  confirmAgreement
);

router.patch(
  '/:id/decline-agreement',
  requireAuth,
  requireRole('freelancer'),
  validate({ params: proposalIdParamSchema }),
  declineAgreement
);

router.patch(
  '/:id/reject',
  requireAuth,
  requireRole('client'),
  validate({ params: proposalIdParamSchema }),
  rejectProposal
);

export default router;
