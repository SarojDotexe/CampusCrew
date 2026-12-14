import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Loader } from '../../components/common';
import { ChatBox, ChatSafetyModal, ConversationList } from '../../components/messaging';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { useChatSafetyGate } from '../../hooks/useChatSafetyGate';
import { messageService } from '../../services/messageService';
import { cn } from '../../utils/cn';

/**
 * Shared mobile-first Messaging page with real-time Socket.IO updates,
 * automatic read receipts, and attachment support.
 */
export default function MessagesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedConversationId = searchParams.get('conversationId');
  const {
    unreadByConversation,
    connectionStatus,
    markConversationRead,
    joinConversation,
    leaveConversation,
    subscribeToMessages,
  } = useRealtime();

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const activeConversationIdRef = useRef(null);
  activeConversationIdRef.current = activeConversation?.id || null;

  const {
    isSafetyModalOpen,
    isConfirmingSafety,
    safetyModalError,
    runWithSafetyGate,
    openSafetyInfo,
    closeSafetyModal,
    confirmSafetyModal,
  } = useChatSafetyGate();

  const hasAcknowledgedSafetyRef = useRef(false);
  hasAcknowledgedSafetyRef.current = Boolean(user?.hasAcknowledgedChatSafety);
  const runWithSafetyGateRef = useRef(runWithSafetyGate);
  runWithSafetyGateRef.current = runWithSafetyGate;

  const enterConversation = useCallback(
    (conv, showMobile = true) => {
      setSendError('');
      setActiveConversation(conv);
      if (showMobile) {
        setMobileShowChat(true);
      }
      markConversationRead(conv.id);
    },
    [markConversationRead]
  );
  const enterConversationRef = useRef(enterConversation);
  enterConversationRef.current = enterConversation;

  useEffect(() => {
    let active = true;
    async function loadConversations() {
      setIsLoading(true);
      try {
        const list = await messageService.getConversations(user.id);
        if (active) {
          setConversations(list);
          if (list.length > 0) {
            const matched = requestedConversationId
              ? list.find((c) => c.id === requestedConversationId)
              : null;
            const targetConv = matched || list[0];

            if (hasAcknowledgedSafetyRef.current) {
              setActiveConversation((prev) => {
                if (matched) return matched;
                return prev ? list.find((c) => c.id === prev.id) || list[0] : list[0];
              });
              if (requestedConversationId) {
                setMobileShowChat(true);
              }
            } else {
              const isDesktop =
                typeof window !== 'undefined' &&
                window.matchMedia &&
                window.matchMedia('(min-width: 768px)').matches;
              if (requestedConversationId || isDesktop) {
                runWithSafetyGateRef.current(() =>
                  enterConversationRef.current(targetConv, Boolean(requestedConversationId))
                );
              }
            }
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadConversations();
    return () => {
      active = false;
    };
  }, [user.id, requestedConversationId]);

  useEffect(() => {
    let active = true;
    const convId = activeConversation?.id;

    if (!convId) {
      setMessages([]);
      return undefined;
    }

    joinConversation(convId);

    async function loadMessages() {
      const list = await messageService.getMessages(convId);
      if (active) {
        setMessages(list);
        markConversationRead(convId);
      }
    }
    loadMessages();

    return () => {
      active = false;
      leaveConversation(convId);
    };
  }, [activeConversation?.id, joinConversation, leaveConversation, markConversationRead]);

  useEffect(() => {
    const unsubscribe = subscribeToMessages((payload) => {
      const incoming = payload?.message;
      const convId = payload?.conversationId || incoming?.conversationId;
      if (!incoming || !convId) return;

      const preview =
        incoming.text ||
        (incoming.attachment?.fileName
          ? `Sent attachment: ${incoming.attachment.fileName}`
          : 'Attachment');

      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === convId);
        if (idx === -1) return prev;
        const updatedConv = {
          ...prev[idx],
          lastMessage: preview,
          updatedAt: incoming.createdAt,
        };
        const rest = prev.filter((c) => c.id !== convId);
        return [updatedConv, ...rest];
      });

      if (activeConversationIdRef.current === convId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
        if (incoming.senderId !== user.id) {
          markConversationRead(convId);
        }
      }
    });

    return unsubscribe;
  }, [subscribeToMessages, markConversationRead, user.id]);

  const handleSelectConversation = (conv) => {
    runWithSafetyGate(() => {
      enterConversation(conv, true);
      if (searchParams.get('conversationId')) {
        searchParams.delete('conversationId');
        setSearchParams(searchParams, { replace: true });
      }
    });
  };

  const handleSendMessage = async ({ text, attachment }) => {
    if (!activeConversation) return;
    setIsSending(true);
    setSendError('');
    try {
      const sent = await messageService.sendMessage(
        {
          conversationId: activeConversation.id,
          text,
          attachment,
        },
        user
      );
      setMessages((prev) => {
        if (prev.some((m) => m.id === sent.id)) return prev;
        return [...prev, sent];
      });
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                lastMessage: sent.text || `Sent attachment: ${sent.attachment?.fileName}`,
                updatedAt: sent.createdAt,
              }
            : c
        );
        return [...updated].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      });
    } catch (err) {
      setSendError(err.message || 'Unable to send message.');
      throw err;
    } finally {
      setIsSending(false);
    }
  };

  return (
    <DashboardLayout
      title="Messages"
      subtitle={
        connectionStatus === 'connected'
          ? 'Real-time order chat connected'
          : 'Collaborate directly on accepted orders'
      }
    >
      {isLoading ? (
        <Loader label="Loading your conversations..." />
      ) : (
        <div className="card-surface overflow-hidden h-[calc(100vh-12rem)] min-h-[460px] flex flex-col md:flex-row">
          {/* Conversation List Pane */}
          <aside
            className={cn(
              'h-full w-full overflow-y-auto border-navy-200 bg-white dark:border-night-border dark:bg-night-card md:w-80 md:shrink-0 md:border-r',
              mobileShowChat ? 'hidden md:block' : 'block'
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b border-navy-100 px-4 py-3 dark:border-night-border">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                Active Chats ({conversations.length})
              </h2>
              <button
                type="button"
                onClick={openSafetyInfo}
                className="inline-flex items-center gap-1 text-xs font-medium text-navy-600 hover:text-amber-700 dark:text-slate-300 dark:hover:text-amber-300"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>Safety Tips</span>
              </button>
            </div>
            <ConversationList
              conversations={conversations}
              activeConversationId={activeConversation?.id}
              currentUserId={user.id}
              unreadByConversation={unreadByConversation}
              onSelect={handleSelectConversation}
            />
          </aside>

          {/* Chat Pane */}
          <section
            className={cn(
              'h-full min-w-0 flex-1',
              mobileShowChat ? 'block' : 'hidden md:block'
            )}
          >
            <ChatBox
              conversation={activeConversation}
              messages={messages}
              currentUserId={user.id}
              onSendMessage={handleSendMessage}
              onBackMobile={() => setMobileShowChat(false)}
              onOpenSafetyTips={openSafetyInfo}
              isSending={isSending}
              sendError={sendError}
            />
          </section>
        </div>
      )}

      <ChatSafetyModal
        isOpen={isSafetyModalOpen}
        onClose={closeSafetyModal}
        onConfirm={confirmSafetyModal}
        isConfirming={isConfirmingSafety}
        error={safetyModalError}
      />
    </DashboardLayout>
  );
}
