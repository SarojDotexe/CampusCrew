import api from './api';

export const uploadService = {
  /**
   * Uploads browser File objects to POST /api/uploads (Cloudinary via Multer).
   * Already-uploaded metadata objects (with a valid url) pass through unchanged.
   */
  async uploadFiles(files = [], purpose = 'tasks') {
    if (!Array.isArray(files) || files.length === 0) return [];

    const existing = files.filter((f) => !f.rawFile && f.url);
    const pending = files.filter((f) => Boolean(f.rawFile));

    if (pending.length === 0) return existing;

    const formData = new FormData();
    pending.forEach((item) => {
      formData.append('files', item.rawFile);
    });

    const { data } = await api.post(`/uploads?purpose=${encodeURIComponent(purpose)}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return [...existing, ...(data.files || [])];
  },
};
