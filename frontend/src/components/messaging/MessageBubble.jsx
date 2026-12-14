import React, { useState } from 'react';
import { Download, Eye, FileText } from 'lucide-react';
import { messageService } from '../../services/messageService';
import { cn } from '../../utils/cn';

function formatMessageTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function isImageAttachment(file = {}) {
  const mime = (file.mimeType || '').toLowerCase();
  const name = (file.fileName || '').toLowerCase();
  return mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(name);
}

function getFileTypeLabel(file = {}) {
  const name = file.fileName || '';
  const dotIdx = name.lastIndexOf('.');
  if (dotIdx !== -1 && dotIdx < name.length - 1) {
    return name.slice(dotIdx + 1).toUpperCase();
  }
  const mime = file.mimeType || '';
  if (mime.includes('pdf')) return 'PDF';
  if (mime.includes('word')) return 'DOC';
  if (mime.includes('presentation')) return 'PPT';
  if (mime.includes('zip')) return 'ZIP';
  return 'FILE';
}

/**
 * Single wrapped MessageBubble with timestamp, clickable image preview,
 * and authenticated document download controls.
 */
export default function MessageBubble({ message, isOwn, onPreviewImage }) {
  const [downloadingIndex, setDownloadingIndex] = useState(null);
  const [downloadError, setDownloadError] = useState('');

  const attachments =
    Array.isArray(message.attachments) && message.attachments.length > 0
      ? message.attachments
      : message.attachment
        ? [message.attachment]
        : [];

  const handleDownload = async (file, idx) => {
    setDownloadError('');
    setDownloadingIndex(idx);
    try {
      await messageService.downloadAttachment(
        message.conversationId,
        message.id,
        idx,
        file.fileName
      );
    } catch (err) {
      setDownloadError(err.message || 'Unable to download attachment.');
    } finally {
      setDownloadingIndex(null);
    }
  };

  return (
    <div className={cn('flex w-full', isOwn ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[84%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 shadow-sm',
          isOwn
            ? 'rounded-br-sm bg-brand-600 text-white'
            : 'rounded-bl-sm border border-navy-200 bg-white text-navy-900 dark:border-night-border dark:bg-night-card dark:text-night-text'
        )}
      >
        {message.text && (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
            {message.text}
          </p>
        )}

        {attachments.length > 0 && (
          <div className={cn('space-y-2', message.text ? 'mt-2.5' : '')}>
            {attachments.map((file, idx) => {
              const isImage = isImageAttachment(file) && Boolean(file.url);
              const isDownloading = downloadingIndex === idx;

              if (isImage) {
                return (
                  <div
                    key={`${file.fileName}_${idx}`}
                    className={cn(
                      'overflow-hidden rounded-xl border',
                      isOwn
                        ? 'border-brand-500/60 bg-brand-700/40'
                        : 'border-navy-200 bg-navy-50 dark:border-night-border dark:bg-night-surface'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewImage?.({
                          ...file,
                          conversationId: message.conversationId,
                          messageId: message.id,
                          attachmentIndex: idx,
                        })
                      }
                      className="group relative block w-full overflow-hidden focus:outline-none"
                      aria-label={`Preview image ${file.fileName}`}
                    >
                      <img
                        src={file.url}
                        alt={file.fileName || 'Chat attachment'}
                        className="max-h-56 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-navy-950/70 px-2 py-0.5 text-[11px] font-medium text-white">
                        <Eye className="h-3 w-3" />
                        View
                      </span>
                    </button>
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                      <span className="truncate font-medium">{file.fileName}</span>
                      <button
                        type="button"
                        disabled={isDownloading}
                        onClick={() => handleDownload(file, idx)}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors',
                          isOwn
                            ? 'bg-white/15 text-white hover:bg-white/25'
                            : 'bg-white text-brand-700 border border-navy-200 hover:bg-brand-50 dark:border-night-border dark:bg-night-card dark:text-brand-300 dark:hover:bg-night-hover'
                        )}
                      >
                        <Download className="h-3 w-3" />
                        {isDownloading ? 'Saving...' : 'Download'}
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={`${file.fileName}_${idx}`}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs',
                    isOwn
                      ? 'border-brand-500/60 bg-brand-700/60 text-white'
                      : 'border-navy-200 bg-navy-50 text-navy-900 dark:border-night-border dark:bg-night-surface dark:text-night-text'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold',
                        isOwn
                          ? 'bg-white/15 text-white'
                          : 'bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
                      )}
                    >
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{file.fileName}</p>
                      <p
                        className={cn(
                          'text-[11px]',
                          isOwn ? 'text-brand-100' : 'text-navy-500 dark:text-night-muted'
                        )}
                      >
                        {getFileTypeLabel(file)}
                        {file.fileSize ? ` • ${file.fileSize}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => handleDownload(file, idx)}
                    className={cn(
                      'inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                      isOwn
                        ? 'bg-white text-brand-700 hover:bg-brand-50'
                        : 'bg-brand-600 text-white hover:bg-brand-700'
                    )}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isDownloading ? 'Saving...' : 'Download'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {downloadError && (
          <p
            role="alert"
            className={cn(
              'mt-1.5 text-[11px]',
              isOwn ? 'text-rose-200' : 'text-rose-600 dark:text-rose-400'
            )}
          >
            {downloadError}
          </p>
        )}

        <p
          className={cn(
            'mt-1 text-right text-[10px]',
            isOwn ? 'text-brand-100' : 'text-navy-400 dark:text-night-muted'
          )}
        >
          {formatMessageTime(message.createdAt)}
        </p>
      </div>
    </div>
  );
}
