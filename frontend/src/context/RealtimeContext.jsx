import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../hooks/useAuth';
import api, { getAuthToken } from '../services/api';
import { messageService } from '../services/messageService';
import { proposalService } from '../services/proposalService';
import { USER_ROLES } from '../utils/constants';

const RealtimeContext = createContext(null);

function resolveSocketOrigin() {
  const base = api.defaults.baseURL || '';
  return base.replace(/\/api\/?$/i, '') || window.location.origin;
}

export function RealtimeProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const socketRef = useRef(null);
  const messageListenersRef = useRef(new Set());
  const proposalListenersRef = useRef(new Set());
  const platformListenersRef = useRef(new Set());

  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [unreadByConversation, setUnreadByConversation] = useState({});
  const [acceptedProposalsCount, setAcceptedProposalsCount] = useState(0);
  const [recentAcceptedProposals, setRecentAcceptedProposals] = useState([]);
  const [pendingReviewsCount, setPendingReviewsCount] = useState(0);
  const [pendingReviews, setPendingReviews] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated || !user?.id || user?.role === USER_ROLES.ADMIN) {
      setUnreadMessagesCount(0);
      setUnreadByConversation({});
      setAcceptedProposalsCount(0);
      setRecentAcceptedProposals([]);
      setPendingReviewsCount(0);
      setPendingReviews([]);
      return;
    }

    try {
      const summary = await messageService.getUnreadSummary();
      setUnreadMessagesCount(summary.unreadMessagesCount);
      setUnreadByConversation(summary.unreadByConversation);
      setAcceptedProposalsCount(summary.acceptedProposalsCount);
      setRecentAcceptedProposals(summary.recentAcceptedProposals);
      setPendingReviewsCount(summary.pendingReviewsCount);
      setPendingReviews(summary.pendingReviews);
    } catch {
      // Non-fatal: keep existing badge state on transient network hiccups
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnectionStatus('disconnected');
      setUnreadMessagesCount(0);
      setUnreadByConversation({});
      setAcceptedProposalsCount(0);
      setRecentAcceptedProposals([]);
      setPendingReviewsCount(0);
      setPendingReviews([]);
      return undefined;
    }

    refreshNotifications();

    const socket = io(resolveSocketOrigin(), {
      withCredentials: true,
      auth: { token: getAuthToken() || undefined },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 15,
      reconnectionDelay: 1500,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnectionStatus('connected');
      refreshNotifications();
    });

    socket.on('disconnect', () => {
      setConnectionStatus('disconnected');
    });

    socket.on('connect_error', () => {
      setConnectionStatus('reconnecting');
    });

    socket.on('message:new', (payload) => {
      const msg = payload?.message;
      const convId = payload?.conversationId || msg?.conversationId;
      if (!msg || !convId) return;

      if (msg.senderId !== user.id) {
        setUnreadByConversation((prev) => {
          const next = { ...prev, [convId]: (prev[convId] || 0) + 1 };
          const total = Object.values(next).reduce((sum, n) => sum + Number(n || 0), 0);
          setUnreadMessagesCount(total);
          return next;
        });
      }

      messageListenersRef.current.forEach((handler) => {
        try {
          handler(payload);
        } catch {
          // Ignore individual subscriber error
        }
      });
    });

    socket.on('messages:read', ({ conversationId }) => {
      if (!conversationId) return;
      setUnreadByConversation((prev) => {
        if (!prev[conversationId]) return prev;
        const next = { ...prev };
        delete next[conversationId];
        const total = Object.values(next).reduce((sum, n) => sum + Number(n || 0), 0);
        setUnreadMessagesCount(total);
        return next;
      });
    });

    const handleProposalNotification = (payload) => {
      const proposal = payload?.proposal;
      if (proposal) {
        setAcceptedProposalsCount((prev) => prev + 1);
        setRecentAcceptedProposals((prev) => [
          {
            id: proposal.id,
            taskId: proposal.taskId,
            taskTitle: proposal.taskTitle || payload?.order?.taskTitle || 'Accepted Project',
            agreementStatus: proposal.agreementStatus || 'Confirmed',
            acceptedAt: new Date().toISOString(),
          },
          ...prev.filter((item) => item.id !== proposal.id),
        ]);
      }

      proposalListenersRef.current.forEach((handler) => {
        try {
          handler(payload);
        } catch {
          // Ignore individual subscriber error
        }
      });
    };

    socket.on('proposal:accepted', handleProposalNotification);
    socket.on('proposal:confirmation_requested', handleProposalNotification);

    socket.on('agreement:confirmed', (payload) => {
      proposalListenersRef.current.forEach((handler) => {
        try {
          handler(payload);
        } catch {
          // Ignore
        }
      });
    });

    socket.on('agreement:declined', (payload) => {
      proposalListenersRef.current.forEach((handler) => {
        try {
          handler(payload);
        } catch {
          // Ignore
        }
      });
    });

    const handleReviewOrCompletionEvent = () => {
      refreshNotifications();
    };

    socket.on('order:completed', handleReviewOrCompletionEvent);
    socket.on('review:counterpart_submitted', handleReviewOrCompletionEvent);
    socket.on('review:published', handleReviewOrCompletionEvent);

    const handlePlatformUpdate = (eventName) => (payload) => {
      platformListenersRef.current.forEach((handler) => {
        try {
          handler(eventName, payload);
        } catch {
          // Ignore individual subscriber error
        }
      });
    };

    socket.on('platform:announcement', handlePlatformUpdate('platform:announcement'));
    socket.on(
      'platform:announcement_deactivated',
      handlePlatformUpdate('platform:announcement_deactivated')
    );
    socket.on('platform:settings_updated', handlePlatformUpdate('platform:settings_updated'));

    return () => {
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [isAuthenticated, user?.id, refreshNotifications]);

  const markConversationRead = useCallback(async (conversationId) => {
    if (!conversationId) return;
    setUnreadByConversation((prev) => {
      if (!prev[conversationId]) return prev;
      const next = { ...prev };
      delete next[conversationId];
      const total = Object.values(next).reduce((sum, n) => sum + Number(n || 0), 0);
      setUnreadMessagesCount(total);
      return next;
    });
    try {
      await messageService.markConversationRead(conversationId);
    } catch {
      // Non-fatal
    }
  }, []);

  const markProposalsSeen = useCallback(async () => {
    setAcceptedProposalsCount(0);
    setRecentAcceptedProposals([]);
    try {
      await proposalService.markProposalsSeen();
    } catch {
      // Non-fatal
    }
  }, []);

  const joinConversation = useCallback((conversationId) => {
    if (socketRef.current && conversationId) {
      socketRef.current.emit('conversation:join', conversationId);
    }
  }, []);

  const leaveConversation = useCallback((conversationId) => {
    if (socketRef.current && conversationId) {
      socketRef.current.emit('conversation:leave', conversationId);
    }
  }, []);

  const subscribeToMessages = useCallback((handler) => {
    messageListenersRef.current.add(handler);
    return () => {
      messageListenersRef.current.delete(handler);
    };
  }, []);

  const subscribeToProposals = useCallback((handler) => {
    proposalListenersRef.current.add(handler);
    return () => {
      proposalListenersRef.current.delete(handler);
    };
  }, []);

  const subscribeToPlatform = useCallback((handler) => {
    platformListenersRef.current.add(handler);
    return () => {
      platformListenersRef.current.delete(handler);
    };
  }, []);

  return (
    <RealtimeContext.Provider
      value={{
        unreadMessagesCount,
        unreadByConversation,
        acceptedProposalsCount,
        recentAcceptedProposals,
        pendingReviewsCount,
        pendingReviews,
        connectionStatus,
        refreshNotifications,
        markConversationRead,
        markProposalsSeen,
        joinConversation,
        leaveConversation,
        subscribeToMessages,
        subscribeToProposals,
        subscribeToPlatform,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    return {
      unreadMessagesCount: 0,
      unreadByConversation: {},
      acceptedProposalsCount: 0,
      recentAcceptedProposals: [],
      pendingReviewsCount: 0,
      pendingReviews: [],
      connectionStatus: 'disconnected',
      refreshNotifications: async () => {},
      markConversationRead: async () => {},
      markProposalsSeen: async () => {},
      joinConversation: () => {},
      leaveConversation: () => {},
      subscribeToMessages: () => () => {},
      subscribeToProposals: () => () => {},
      subscribeToPlatform: () => () => {},
    };
  }
  return ctx;
}
