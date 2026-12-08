import 'dotenv/config';

function parseAllowedOrigins(rawValue) {
  const fallback = ['http://localhost:5173', 'https://frontend-sepia-five-22.vercel.app'];
  if (!rawValue) return fallback;
  return rawValue
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function parseCommissionRate(rawValue) {
  if (rawValue === undefined || rawValue === '') return 0.05;
  const num = Number(rawValue);
  if (Number.isNaN(num) || num < 0 || num > 0.5) {
    throw new Error('PLATFORM_COMMISSION_RATE must be a decimal between 0 and 0.5 (e.g., 0.05).');
  }
  return num;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 5000,
  allowedOrigins: parseAllowedOrigins(process.env.CLIENT_URL),
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test' ? 'campuscrew_test_only_secret_key_32chars!' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  commissionRate: parseCommissionRate(process.env.PLATFORM_COMMISSION_RATE),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
};
