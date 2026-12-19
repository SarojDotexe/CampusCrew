import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Download, Paperclip, Send, ShieldCheck, X } from 'lucide-react';
import { Avatar, Button, Modal } from '../common';
import { messageService } from '../../services/messageService';
import MessageBubble from './MessageBubble';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_CHAT_EXT_REGEX = /\.(jpg|jpeg|png|webp|pdf|doc|docx|ppt|pptx|xls|xlsx|txt|zip)$/i;

/**
 * Responsive ChatBox with sticky peer header, real-time message list,
 * image viewer modal, and attachment validation.
 */
export default function ChatBox({
  conversation,
  messages = [],
  currentUserId,
  onSendMessage,
  onBackMobile,
  onOpenSafetyTips,
  isSending = false,
  sendError = '',
}) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [pickerError, setPickerError] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [isDownloadingModal, setIsDownloadingModal] = useState(false);

  const fileInputRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, conversation?.id]);

  useEffect(() => {
    return () => {
      if (attachment?.previewUrl) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
    };
  }, [attachment]);

  if (!conversation) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-sm text-navy-500 dark:text-night-muted">
        Select a conversation from the list to start messaging.
      </div>
    );
  }

  const peerProfile = Array.isArray(conversation.participantProfiles)
    ? conversation.participantProfiles.find((p) => String(p.id) !== String(currentUserId))
    : null;
  const isClient = conversation.clientId === currentUserId;
  const peerId = peerProfile?.id || (isClient ? conversation.freelancerId : conversation.clientId);
  const peerName =
    peerProfile?.name || (isClient ? conversation.freelancerName : conversation.clientName);
  const peerAvatar =
    peerProfile?.avatar || (isClient ? conversation.freelancerAvatar : conversation.clientAvatar);
  const peerRole = peerProfile?.role || (isClient ? 'freelancer' : 'client');
  const peerRoleLabel = peerRole === 'freelancer' ? 'Freelancer' : 'Client';
  const peerProfilePath =
    peerRole === 'freelancer' ? `/freelancers/${peerId}` : `/clients/${peerId}`;
  const contextSubtitle =
    conversation.conversationType === 'direct'
      ? 'Direct Conversation'
      : conversation.conversationType === 'proposal'
        ? `Proposal Discussion • ${conversation.taskTitle}`
        : conversation.taskTitle;

  const clearAttachment = () => {
    if (attachment?.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
    setAttachment(null);
  };

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPickerError('');
    if (!ALLOWED_CHAT_EXT_REGEX.test(file.name)) {
      setPickerError('Unsupported file type. Allowed: JPG, PNG, WEBP, PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, ZIP.');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setPickerError('File exceeds the 5 MB attachment limit.');
      return;
    }

    if (attachment?.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }

    const isImg = file.type.startsWith('image/');
    setAttachment({
      rawFile: file,
      fileName: file.name,
      fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      mimeType: file.type,
      previewUrl: isImg ? URL.createObjectURL(file) : '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim() && !attachment) return;
    setPickerError('');
    try {
      await onSendMessage({ text, attachment });
      setText('');
      clearAttachment();
    } catch {
      // Error surfaced via sendError prop from MessagesPage
    }
  };

  const handleModalDownload = async () => {
    if (!previewImage) return;
    setIsDownloadingModal(true);
    try {
      await messageService.downloadAttachment(
        previewImage.conversationId,
        previewImage.messageId,
        previewImage.attachmentIndex || 0,
        previewImage.fileName
      );
    } finally {
      setIsDownloadingModal(false);
    }
  };

  const activeError = pickerError || sendError;

  return (
    <div className="flex h-full flex-col bg-navy-50/50 dark:bg-night-bg/60">
      {/* Chat Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-navy-200 bg-white px-3 py-3 dark:border-night-border dark:bg-night-surface sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to conversations"
            className="touch-target inline-flex shrink-0 items-center justify-center rounded-lg text-navy-600 hover:bg-navy-100 dark:text-slate-300 dark:hover:bg-night-hover md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <Avatar src={peerAvatar} name={peerName} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {peerId ? (
                <Link
                  to={peerProfilePath}
                  className="truncate text-sm font-semibold text-navy-900 hover:text-brand-600 dark:text-night-text dark:hover:text-brand-400"
                >
                  {peerName}
                </Link>
              ) : (
                <p className="truncate text-sm font-semibold text-navy-900 dark:text-night-text">
                  {peerName}
                </p>
              )}
              <span className="shrink-0 text-[11px] font-medium text-navy-400 dark:text-night-muted">
                • {peerRoleLabel}
              </span>
            </div>
            <p className="truncate text-xs text-navy-500 dark:text-night-muted">
              {contextSubtitle}
            </p>
          </div>
        </div>

        {onOpenSafetyTips && (
          <button
            type="button"
            onClick={onOpenSafetyTips}
            aria-label="View safety tips"
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-navy-200 bg-navy-50/70 px-2.5 py-1 text-xs font-medium text-navy-700 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-800 dark:border-night-border dark:bg-night-card dark:text-slate-200 dark:hover:border-amber-500/40 dark:hover:bg-amber-500/15 dark:hover:text-amber-300 transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span className="hidden sm:inline">Safety Tips</span>
          </button>
        )}
      </div>

      {/* Scrollable Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5 space-y-3">
        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isOwn={msg.senderId === currentUserId}
            onPreviewImage={setPreviewImage}
          />
        ))}
        <div ref={endRef} />
      </div>

      {/* Fixed Bottom Input Composer */}
      <div className="shrink-0 border-t border-navy-200 bg-white p-3 dark:border-night-border dark:bg-night-surface sm:p-4 space-y-2">
        {activeError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{activeError}</span>
          </div>
        )}

        {attachment && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-200">
            <span className="inline-flex items-center gap-2 truncate">
              {attachment.previewUrl ? (
                <img
                  src={attachment.previewUrl}
                  alt={attachment.fileName}
                  className="h-8 w-8 rounded object-cover border border-brand-200 dark:border-brand-500/40"
                />
              ) : (
                <Paperclip className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">
                {attachment.fileName} ({attachment.fileSize})
              </span>
            </span>
            <button
              type="button"
              onClick={clearAttachment}
              aria-label="Remove attachment"
              className="inline-flex h-7 w-7 items-center justify-center rounded text-brand-700 hover:bg-brand-100 dark:text-brand-300 dark:hover:bg-brand-500/25"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip"
            onChange={handleFilePick}
            className="sr-only"
            aria-label="Attach file to message"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach file"
            className="touch-target inline-flex shrink-0 items-center justify-center rounded-xl border border-navy-200 bg-navy-50 text-navy-600 hover:bg-navy-100 dark:border-night-border dark:bg-night-card dark:text-slate-300 dark:hover:bg-night-hover"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a message..."
            aria-label="Message text"
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-navy-300 bg-white px-3.5 py-2 text-base sm:text-sm text-navy-900 placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-night-border dark:bg-night-card dark:text-night-text dark:placeholder:text-slate-500 dark:focus:border-brand-400"
          />

          <Button
            type="submit"
            variant="primary"
            disabled={isSending || (!text.trim() && !attachment)}
            isLoading={isSending}
            aria-label="Send message"
            className="shrink-0 px-3.5 sm:px-4"
            leftIcon={<Send className="h-4 w-4" />}
          >
            <span className="hidden sm:inline">Send</span>
          </Button>
        </form>
      </div>

      {/* Image Preview Lightbox Modal */}
      <Modal
        isOpen={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        title={previewImage?.fileName || 'Image Preview'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setPreviewImage(null)}>
              Close
            </Button>
            <Button
              variant="primary"
              isLoading={isDownloadingModal}
              leftIcon={<Download className="h-4 w-4" />}
              onClick={handleModalDownload}
            >
              Download Image
            </Button>
          </>
        }
      >
        {previewImage?.url && (
          <div className="flex justify-center rounded-xl bg-navy-950/5 p-2 dark:bg-night-bg">
            <img
              src={previewImage.url}
              alt={previewImage.fileName}
              className="max-h-[65vh] w-auto rounded-lg object-contain"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
