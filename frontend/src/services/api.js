import axios from 'axios';

// In-memory JWT fallback for cross-origin deployments where third-party cookies may be blocked.
// Never persisted in localStorage.
let inMemoryToken = null;

export function setAuthToken(token) {
  inMemoryToken = token || null;
}

export function getAuthToken() {
  return inMemoryToken;
}

/**
 * Resolves and normalizes the backend API base URL so every service request
 * targets `<origin>/api` without silently falling back to localhost in production.
 */
function resolveApiBaseUrl() {
  const configuredUrl = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    ''
  ).trim();

  if (import.meta.env.PROD && !configuredUrl) {
    throw new Error(
      'Missing VITE_API_URL in production build. Configure VITE_API_URL in your deployment environment variables and redeploy without build cache.'
    );
  }

  const rawBaseUrl = configuredUrl || 'http://localhost:5000/api';
  const withoutTrailingSlashes = rawBaseUrl.replace(/\/+$/, '');
  const withoutDuplicateApi = withoutTrailingSlashes.replace(/(?:\/api)+$/i, '');

  return `${withoutDuplicateApi}/api`;
}

const baseURL = resolveApiBaseUrl();

const api = axios.create({
  baseURL,
  timeout: 45000, // Allows Render free-tier cold start wake-up (30-60s)
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    if (inMemoryToken) {
      config.headers.Authorization = `Bearer ${inMemoryToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.code === 'ECONNABORTED') {
      return Promise.reject(
        new Error('The server is waking up or timed out. Please wait a moment and try again.')
      );
    }

    let responseMessage = error?.response?.data?.message;
    if (!responseMessage && typeof Blob !== 'undefined' && error?.response?.data instanceof Blob) {
      const blobType = (error.response.data.type || '').toLowerCase();
      if (blobType.includes('json')) {
        try {
          const text = await error.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed?.message) {
            responseMessage = parsed.message;
          }
        } catch {
          // Fall through to generic Axios error message
        }
      }
    }

    const message =
      responseMessage ||
      error?.message ||
      'An unexpected network error occurred.';
    return Promise.reject(new Error(message));
  }
);

export default api;
