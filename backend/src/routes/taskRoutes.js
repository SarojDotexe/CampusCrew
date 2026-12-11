import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getMyTasks,
  getTaskById,
  getTasks,
  updateTask,
} from '../controllers/taskController.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskIdParamSchema,
  updateTaskSchema,
} from '../validators/taskValidators.js';

const router = Router();

// Public marketplace listing & filters
router.get('/', validate({ query: listTasksQuerySchema }), getTasks);

// Client's own tasks (must be declared before /:id)
router.get('/my', requireAuth, requireRole('client'), getMyTasks);

// Public single task details (pickupPoint unlocked only for owner or accepted freelancer)
router.get('/:id', optionalAuth, validate({ params: taskIdParamSchema }), getTaskById);

// Client-only mutations
router.post('/', requireAuth, requireRole('client'), validate({ body: createTaskSchema }), createTask);
router.patch(
  '/:id',
  requireAuth,
  requireRole('client'),
  validate({ params: taskIdParamSchema, body: updateTaskSchema }),
  updateTask
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('client'),
  validate({ params: taskIdParamSchema }),
  deleteTask
);

export default router;
