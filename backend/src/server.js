import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { initSocketServer } from './socket/index.js';

async function startServer() {
  try {
    if (!env.jwtSecret || env.jwtSecret.length < 16) {
      throw new Error('JWT_SECRET must be configured with at least 16 characters.');
    }
    await connectDatabase(env.mongoUri);

    const httpServer = http.createServer(app);
    initSocketServer(httpServer);

    httpServer.listen(env.port, () => {
      console.log(`CampusCrew API listening on port ${env.port} (${env.nodeEnv})`);
    });

    const shutdown = async () => {
      await disconnectDatabase();
      httpServer.close(() => process.exit(0));
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[CampusCrew Startup Error]', err.message);
    process.exit(1);
  }
}

startServer();
