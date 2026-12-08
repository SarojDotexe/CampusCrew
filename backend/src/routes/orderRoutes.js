import { Router } from 'express';
import {
  completeOrder,
  getMyOrders,
  getOrderById,
  submitOrderWork,
} from '../controllers/orderController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { orderIdParamSchema, submitWorkSchema } from '../validators/orderValidators.js';

const router = Router();

router.get('/my', requireAuth, getMyOrders);
router.get('/:id', requireAuth, validate({ params: orderIdParamSchema }), getOrderById);

router.patch(
  '/:id/submit',
  requireAuth,
  requireRole('freelancer'),
  validate({ params: orderIdParamSchema, body: submitWorkSchema }),
  submitOrderWork
);

router.patch(
  '/:id/complete',
  requireAuth,
  requireRole('client'),
  validate({ params: orderIdParamSchema }),
  completeOrder
);

export default router;
