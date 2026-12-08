import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout';
import { Loader } from '../../components/common';
import { ChatBox, ConversationList } from '../../components/messaging';
import { useAuth } from '../../hooks/useAuth';
import { messageService } from '../../services/messageService';
import { cn } from '../../utils/cn';

/**
 * Shared mobile-first Messaging page for Clients and Freelancers.
 * Mobile (<768px): switches cleanly between full-screen ConversationList and ChatBox.
 * Tablet/Desktop (768px+): side-by-side split view.
 */
export default function MessagesPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadConversations() {
      setIsLoading(true);
      try {
        const list = await messageService.getConversations(user.id);
        if (active) {
          setConversations(list);
          if (list.length > 0) {
            setActiveConversation(list[0]);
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
  }, [user.id]);

  useEffect(() => {
    let active = true;
    async function loadMessages() {
      if (!activeConversation) {
        setMessages([]);
        return;
      }
      const list = await messageService.getMessages(activeConversation.id);
      if (active) setMessages(list);
    }
    loadMessages();
    return () => {
      active = false;
    };
  }, [activeConversation]);

  const handleSelectConversation = (conv) => {
    setActiveConversation(conv);
    setMobileShowChat(true);
  };

  const handleSendMessage = async ({ text, attachment }) => {
    if (!activeConversation) return;
    setIsSending(true);
    try {
      const sent = await messageService.sendMessage(
        {
          conversationId: activeConversation.id,
          text,
          attachment,
        },
        user
      );
      setMessages((prev) => [...prev, sent]);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                lastMessage: sent.text || `Sent attachment: ${sent.attachment?.fileName}`,
                updatedAt: sent.createdAt,
              }
            : c
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <DashboardLayout
      title="Messages"
      subtitle="Collaborate directly on accepted orders (Socket.IO ready)"
    >
      {isLoading ? (
        <Loader label="Loading your conversations..." />
      ) : (
        <div className="card-surface overflow-hidden h-[calc(100vh-12rem)] min-h-[460px] flex flex-col md:flex-row">
          {/* Conversation List Pane */}
          <aside
            className={cn(
              'h-full w-full overflow-y-auto border-navy-200 bg-white md:w-80 md:shrink-0 md:border-r',
              mobileShowChat ? 'hidden md:block' : 'block'
            )}
          >
            <div className="border-b border-navy-100 px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-navy-500">
                Active Order Chats ({conversations.length})
              </h2>
            </div>
            <ConversationList
              conversations={conversations}
              activeConversationId={activeConversation?.id}
              currentUserId={user.id}
              onSelect={handleSelectConversation}
            />
          </aside>

          {/* Chat Window Pane */}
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
              isSending={isSending}
            />
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
