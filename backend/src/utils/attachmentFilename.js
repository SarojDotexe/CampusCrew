import path from 'node:path';

const EXTENSION_TO_MIME = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
};

const MIME_TO_EXTENSION = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'text/plain': '.txt',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
};

function normalizeMime(rawMime) {
  return String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
}

/**
 * Strips path segments, control characters, and reserved filesystem/header characters
 * while preserving readable Unicode characters and spaces.
 */
export function sanitizeDownloadFilename(name = 'attachment', fallback = 'attachment') {
  const base = path.posix.basename(String(name || '').replace(/\\/g, '/'));
  const cleaned = base
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');

  if (!cleaned) return fallback;
  return cleaned.slice(0, 180);
}

/**
 * Produces a safe Cloudinary filename_override value from Multer's originalname.
 * For `raw` resources (PDF, DOCX, XLSX, etc.), preserves the extension so Cloudinary
 * does not store the file under a generic extensionless ID like `file_c7g14w`.
 * For `image` resources, omits the extension because Cloudinary appends the detected format.
 */
export function sanitizeUploadFilenameOverride(originalname = 'file', isImage = false) {
  const safeName = sanitizeDownloadFilename(originalname, isImage ? 'image' : 'document');
  const ext = path.extname(safeName).toLowerCase();
  const stem = ext ? safeName.slice(0, -ext.length) : safeName;
  const safeStem =
    stem
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 100) || (isImage ? 'image' : 'document');

  if (isImage) {
    return safeStem;
  }

  const safeExt = /^\.[a-z0-9]{1,10}$/.test(ext) ? ext : '';
  return `${safeStem}${safeExt}`;
}

/**
 * Extracts a lowercase extension from a URL path if it looks like a real file extension.
 */
function getExtensionFromUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    const ext = path.posix.extname(parsed.pathname || '').toLowerCase();
    return EXTENSION_TO_MIME[ext] ? ext : '';
  } catch {
    return '';
  }
}

/**
 * Resolves the most accurate Content-Type for an attachment.
 * Prefers known extension mappings whenever stored or upstream MIME types are missing
 * or generic (`application/octet-stream`).
 */
export function resolveAttachmentMimeType(fileName, storedMimeType, upstreamContentType) {
  const stored = normalizeMime(storedMimeType);
  const upstream = normalizeMime(upstreamContentType);
  const ext = path.extname(String(fileName || '')).toLowerCase();
  const extMime = EXTENSION_TO_MIME[ext] || '';

  if (stored && stored !== 'application/octet-stream' && stored !== 'binary/octet-stream') {
    return stored === 'text/plain' ? 'text/plain; charset=utf-8' : stored;
  }

  if (extMime) {
    return extMime;
  }

  if (upstream && upstream !== 'application/octet-stream' && upstream !== 'binary/octet-stream') {
    return upstream === 'text/plain' ? 'text/plain; charset=utf-8' : upstream;
  }

  return 'application/octet-stream';
}

/**
 * Ensures the download filename preserves its original extension or restores the matching
 * extension from MIME type / source URL when missing.
 */
export function ensureFilenameWithExtension(fileName, mimeType, fallbackUrl = '') {
  const safe = sanitizeDownloadFilename(fileName, 'attachment');
  const currentExt = path.extname(safe).toLowerCase();
  if (currentExt && /^\.[a-z0-9]{1,10}$/.test(currentExt)) {
    return safe;
  }

  const normalizedMime = normalizeMime(mimeType);
  const inferredExt = MIME_TO_EXTENSION[normalizedMime] || getExtensionFromUrl(fallbackUrl);
  if (!inferredExt) {
    return safe;
  }

  const maxStemLen = Math.max(1, 180 - inferredExt.length);
  return `${safe.slice(0, maxStemLen)}${inferredExt}`;
}

function encodeRFC5987ValueChars(value) {
  return encodeURIComponent(value).replace(/['()*]/g, (ch) =>
    `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

/**
 * Builds an RFC 6266 / RFC 5987 Content-Disposition header with both a safe quoted ASCII
 * filename fallback and a UTF-8 encoded filename* parameter.
 */
export function buildContentDispositionHeader(fileName) {
  const safe = sanitizeDownloadFilename(fileName, 'attachment');
  const ext = path.extname(safe);
  const stem = ext ? safe.slice(0, -ext.length) : safe;

  const asciiStem = stem
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_')
    .trim();
  const asciiExt = ext.replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '');
  const asciiFallback = `${asciiStem || 'attachment'}${asciiExt}`;

  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeRFC5987ValueChars(safe)}`;
}

/**
 * Extracts Cloudinary asset metadata (resourceType, deliveryType, publicId, format)
 * from a Cloudinary delivery URL and optional stored publicId.
 */
export function parseCloudinaryAsset(rawUrl, storedPublicId = '') {
  if (!rawUrl) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (!parsed.hostname.endsWith('.cloudinary.com')) {
    return null;
  }

  const match = parsed.pathname.match(
    /^\/[^/]+\/(image|video|raw)\/(upload|authenticated|private)\/(?:.*?\/)?(?:v\d+\/)?(.+)$/
  );
  if (!match) {
    return null;
  }

  const resourceType = match[1];
  const deliveryType = match[2];
  let urlPublicPart = match[3];
  try {
    urlPublicPart = decodeURIComponent(urlPublicPart);
  } catch {
    // Keep raw path segment if percent-decoding fails
  }

  if (resourceType === 'raw') {
    return {
      resourceType,
      deliveryType,
      publicId: storedPublicId || urlPublicPart,
      format: '',
    };
  }

  const ext = path.posix.extname(urlPublicPart);
  const format = ext ? ext.slice(1).toLowerCase() : '';
  const strippedUrlId = ext ? urlPublicPart.slice(0, -ext.length) : urlPublicPart;

  return {
    resourceType,
    deliveryType,
    publicId: storedPublicId || strippedUrlId,
    format,
  };
}
