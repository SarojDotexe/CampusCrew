import React from 'react';
import { Paperclip } from 'lucide-react';
import { cn } from '../../utils/cn';

function formatMessageTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Single wrapped MessageBubble with timestamp and optional attachment pill.
 */
export default function MessageBubble({ message, isOwn }) {
  return (
    <div className={cn('flex w-full', isOwn ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[84%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 shadow-sm',
          isOwn
            ? 'rounded-br-sm bg-brand-600 text-white'
            : 'rounded-bl-sm border border-navy-200 bg-white text-navy-900'
        )}
      >
        {message.text && (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
            {message.text}
          </p>
        )}

        {message.attachment && (
          <div
            className={cn(
              'mt-2 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs',
              isOwn ? 'bg-brand-700/70 text-white' : 'bg-navy-100 text-navy-800'
            )}
          >
            <Paperclip className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{message.attachment.fileName}</span>
          </div>
        )}

        <p
          className={cn(
            'mt-1 text-right text-[10px]',
            isOwn ? 'text-brand-100' : 'text-navy-400'
          )}
        >
          {formatMessageTime(message.createdAt)}
        </p>
      </div>
    </div>
  );
}
