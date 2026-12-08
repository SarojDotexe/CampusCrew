import React from 'react';
import { MessageSquare } from 'lucide-react';
import { Avatar, EmptyState } from '../common';
import { formatDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

/**
 * ConversationList displaying active/completed order chats.
 */
export default function ConversationList({
  conversations = [],
  activeConversationId,
  currentUserId,
  onSelect,
}) {
  if (conversations.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          icon={MessageSquare}
          title="No active chats yet"
          description="Messaging unlocks automatically once a proposal is accepted."
          className="border-0 bg-navy-50/70 py-10 shadow-none"
        />
      </div>
    );
  }

  return (
    <ul className="divide-y divide-navy-100" role="listbox" aria-label="Conversations">
      {conversations.map((conv) => {
        const isClient = conv.clientId === currentUserId;
        const peerName = isClient ? conv.freelancerName : conv.clientName;
        const isSelected = conv.id === activeConversationId;

        return (
          <li key={conv.id}>
            <button
              type="button"
              onClick={() => onSelect(conv)}
              aria-selected={isSelected}
              className={cn(
                'flex min-h-[68px] w-full items-start gap-3 px-4 py-3.5 text-left transition-colors',
                isSelected ? 'bg-brand-50/80' : 'hover:bg-navy-50 active:bg-navy-100'
              )}
            >
              <Avatar name={peerName} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-navy-900">{peerName}</p>
                  <span className="shrink-0 text-[11px] text-navy-400">
                    {formatDate(conv.updatedAt)}
                  </span>
                </div>
                <p className="truncate text-xs font-medium text-brand-600">{conv.taskTitle}</p>
                <p className="mt-0.5 truncate text-xs text-navy-500">{conv.lastMessage}</p>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
