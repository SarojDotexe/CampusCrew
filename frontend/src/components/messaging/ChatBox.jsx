import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Paperclip, Send, X } from 'lucide-react';
import { Avatar, Button } from '../common';
import MessageBubble from './MessageBubble';

/**
 * Responsive ChatBox with sticky peer header, scrollable message history,
 * and fixed bottom composer with attachment selector.
 */
export default function ChatBox({
  conversation,
  messages = [],
  currentUserId,
  onSendMessage,
  onBackMobile,
  isSending = false,
}) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState(null);
  const fileInputRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, conversation?.id]);

  if (!conversation) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-sm text-navy-500">
        Select a conversation from the list to start messaging.
      </div>
    );
  }

  const isClient = conversation.clientId === currentUserId;
  const peerName = isClient ? conversation.freelancerName : conversation.clientName;
  const peerRoleLabel = isClient ? 'Freelancer' : 'Client';

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachment({
      rawFile: file,
      fileName: file.name,
      fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      mimeType: file.type,
    });
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim() && !attachment) return;
    await onSendMessage({ text, attachment });
    setText('');
    setAttachment(null);
  };

  return (
    <div className="flex h-full flex-col bg-navy-50/50">
      {/* Chat Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-navy-200 bg-white px-3 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to conversations"
            className="touch-target inline-flex shrink-0 items-center justify-center rounded-lg text-navy-600 hover:bg-navy-100 md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <Avatar name={peerName} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isClient ? (
                <Link
                  to={`/freelancers/${conversation.freelancerId}`}
                  className="truncate text-sm font-semibold text-navy-900 hover:text-brand-600"
                >
                  {peerName}
                </Link>
              ) : (
                <p className="truncate text-sm font-semibold text-navy-900">{peerName}</p>
              )}
              <span className="shrink-0 text-[11px] font-medium text-navy-400">
                • {peerRoleLabel}
              </span>
            </div>
            <p className="truncate text-xs text-navy-500">{conversation.taskTitle}</p>
          </div>
        </div>
      </div>

      {/* Scrollable Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5 space-y-3">
        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isOwn={msg.senderId === currentUserId}
          />
        ))}
        <div ref={endRef} />
      </div>

      {/* Fixed Bottom Input Composer */}
      <div className="shrink-0 border-t border-navy-200 bg-white p-3 sm:p-4 space-y-2">
        {attachment && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs text-brand-800">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Paperclip className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{attachment.fileName}</span>
            </span>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remove attachment"
              className="inline-flex h-7 w-7 items-center justify-center rounded text-brand-700 hover:bg-brand-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFilePick}
            className="sr-only"
            aria-label="Attach file to message"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach file"
            className="touch-target inline-flex shrink-0 items-center justify-center rounded-xl border border-navy-200 bg-navy-50 text-navy-600 hover:bg-navy-100"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a message..."
            aria-label="Message text"
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-navy-300 bg-white px-3.5 py-2 text-base sm:text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />

          <Button
            type="submit"
            variant="primary"
            disabled={isSending || (!text.trim() && !attachment)}
            aria-label="Send message"
            className="shrink-0 px-3.5 sm:px-4"
            leftIcon={<Send className="h-4 w-4" />}
          >
            <span className="hidden sm:inline">Send</span>
          </Button>
        </form>
      </div>
    </div>
  );
}
