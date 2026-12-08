import { Router } from 'express';
import { uploadFiles } from '../controllers/uploadController.js';
import { requireAuth } from '../middleware/auth.js';
import { MAX_FILES_PER_REQUEST, uploadMiddleware } from '../middleware/upload.js';

const router = Router();

// Accepts up to 5 files under field name "files"
router.post(
  '/',
  requireAuth,
  uploadMiddleware.array('files', MAX_FILES_PER_REQUEST),
  uploadFiles
);

export default router;
