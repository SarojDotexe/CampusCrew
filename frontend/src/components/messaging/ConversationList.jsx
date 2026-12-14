import React from 'react';
import { MessageSquare } from 'lucide-react';
import { Avatar, EmptyState } from '../common';
import { formatDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

/**
 * ConversationList displaying active/completed order chats with unread counts and avatars.
 */
export default function ConversationList({
  conversations = [],
  activeConversationId,
  currentUserId,
  unreadByConversation = {},
  onSelect,
}) {
  if (conversations.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          icon={MessageSquare}
          title="No active chats yet"
          description="Messaging unlocks automatically once a proposal is accepted."
          className="border-0 bg-navy-50/70 py-10 shadow-none dark:bg-night-surface/60"
        />
      </div>
    );
  }

  return (
    <ul
      className="divide-y divide-navy-100 dark:divide-night-border"
      role="listbox"
      aria-label="Conversations"
    >
      {conversations.map((conv) => {
        const peerProfile = Array.isArray(conv.participantProfiles)
          ? conv.participantProfiles.find((p) => String(p.id) !== String(currentUserId))
          : null;
        const isClient = conv.clientId === currentUserId;
        const peerName = peerProfile?.name || (isClient ? conv.freelancerName : conv.clientName);
        const peerAvatar =
          peerProfile?.avatar || (isClient ? conv.freelancerAvatar : conv.clientAvatar);
        const isSelected = conv.id === activeConversationId;
        const unreadCount = Number(unreadByConversation[conv.id] ?? conv.unreadCount ?? 0);
        const typeLabel =
          conv.conversationType === 'direct'
            ? 'Direct Message'
            : conv.conversationType === 'proposal'
              ? `Negotiation • ${conv.taskTitle}`
              : conv.taskTitle;

        return (
          <li key={conv.id}>
            <button
              type="button"
              onClick={() => onSelect(conv)}
              aria-selected={isSelected}
              className={cn(
                'flex min-h-[68px] w-full items-start gap-3 px-4 py-3.5 text-left transition-colors',
                isSelected
                  ? 'bg-brand-50/80 dark:bg-brand-500/15'
                  : 'hover:bg-navy-50 active:bg-navy-100 dark:hover:bg-night-hover dark:active:bg-night-surface'
              )}
            >
              <div className="relative shrink-0">
                <Avatar src={peerAvatar} name={peerName} size="md" />
                {unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-rose-600 ring-2 ring-white dark:ring-night-card"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p
                    className={cn(
                      'truncate text-sm text-navy-900 dark:text-night-text',
                      unreadCount > 0 ? 'font-bold' : 'font-semibold'
                    )}
                  >
                    {peerName}
                  </p>
                  <span className="shrink-0 text-[11px] text-navy-400 dark:text-night-muted">
                    {formatDate(conv.updatedAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-medium text-brand-600 dark:text-brand-400">
                    {typeLabel}
                  </p>
                  {unreadCount > 0 && (
                    <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </div>
                <p
                  className={cn(
                    'mt-0.5 truncate text-xs',
                    unreadCount > 0
                      ? 'font-semibold text-navy-800 dark:text-slate-200'
                      : 'text-navy-500 dark:text-night-muted'
                  )}
                >
                  {conv.lastMessage}
                </p>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
