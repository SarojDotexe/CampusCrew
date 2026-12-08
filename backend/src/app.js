import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { sanitizeRequestInput } from './middleware/sanitize.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import proposalRoutes from './routes/proposalRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import freelancerRoutes from './routes/freelancerRoutes.js';
import { AppError } from './utils/AppError.js';

const app = express();

// Trust first proxy (required on Render/Vercel proxies for rate limiting & secure cookies)
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

// Strict CORS allowlist
app.use(
  cors({
    origin(origin, callback) {
      // Allow tools/health checks with no Origin header (e.g., curl, Render probes)
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, '');
      if (env.allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new AppError(`CORS blocked request from origin: ${origin}`, 403, 'CORS_ERROR'));
    },
    credentials: true,
  })
);

// Body & cookie parsing with safe payload limit
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(sanitizeRequestInput);
app.use(cookieParser());

// General API rate limit
app.use('/api', apiRateLimiter);

// Routes
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    name: 'CampusCrew API',
    health: '/api/health',
  });
});

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/proposals', proposalRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/freelancers', freelancerRoutes);

// 404 & global error handler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
