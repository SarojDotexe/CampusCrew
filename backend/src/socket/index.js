import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME } from '../middleware/auth.js';
import { Conversation } from '../models/Conversation.js';
import { User } from '../models/User.js';
import { assertUserCanAuthenticate } from '../utils/sessionGuard.js';

let ioInstance = null;

function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(value);
    }
  }
  return cookies;
}

function extractSocketToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.trim();
  }

  const headerAuth = socket.handshake.headers?.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }

  const cookies = parseCookies(socket.handshake.headers?.cookie);
  return cookies[AUTH_COOKIE_NAME] || null;
}

function isParticipant(participants, userId) {
  return (
    Array.isArray(participants) &&
    participants.some((p) => String(p?._id || p) === String(userId))
  );
}

/**
 * Initializes Socket.IO on the shared HTTP server with JWT auth and room authorization.
 */
export function initSocketServer(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (env.allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error('CORS blocked Socket.IO origin'));
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  ioInstance.use(async (socket, next) => {
    try {
      if (!env.jwtSecret) {
        return next(new Error('Authentication is not configured.'));
      }
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error('Authentication required.'));
      }

      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub);
      await assertUserCanAuthenticate(user, decoded);

      socket.user = {
        id: String(user._id),
        role: user.role,
      };
      return next();
    } catch (err) {
      return next(new Error(err?.message || 'Invalid or expired session token.'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    socket.on('conversation:join', async (conversationId, ack) => {
      try {
        if (!mongoose.Types.ObjectId.isValid(conversationId)) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Invalid conversation ID.' });
          return;
        }
        const conversation = await Conversation.findById(conversationId);
        if (!conversation || !isParticipant(conversation.participants, userId)) {
          if (typeof ack === 'function') {
            ack({ ok: false, error: 'Not authorized to access this conversation.' });
          }
          return;
        }

        await socket.join(`conv:${conversationId}`);
        if (typeof ack === 'function') ack({ ok: true, conversationId: String(conversationId) });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, error: 'Failed to join conversation.' });
      }
    });

    socket.on('conversation:leave', (conversationId) => {
      if (conversationId) {
        socket.leave(`conv:${conversationId}`);
      }
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}

export function disconnectUserSockets(userId) {
  if (!ioInstance || !userId) return;
  ioInstance.in(`user:${userId}`).disconnectSockets(true);
}

export function emitToConversation(conversationId, event, payload) {
  if (!ioInstance || !conversationId) return;
  ioInstance.to(`conv:${conversationId}`).emit(event, payload);
}
