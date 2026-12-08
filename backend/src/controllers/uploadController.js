import { uploadService } from '../services/uploadService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const uploadFiles = asyncHandler(async (req, res) => {
  const files = req.files || (req.file ? [req.file] : []);
  const purpose = req.query.purpose || req.body?.purpose || 'tasks';
  const uploaded = await uploadService.uploadFiles(files, req.user.id, purpose);

  res.status(201).json({
    success: true,
    files: uploaded,
  });
});
