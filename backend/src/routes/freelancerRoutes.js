import { Router } from 'express';
import {
  getFreelancerProfile,
  listFeaturedFreelancers,
} from '../controllers/reviewController.js';
import { validate } from '../middleware/validate.js';
import { publicFreelancerParamSchema } from '../validators/reviewValidators.js';

const router = Router();

router.get('/', listFeaturedFreelancers);
router.get('/:id', validate({ params: publicFreelancerParamSchema }), getFreelancerProfile);

export default router;
