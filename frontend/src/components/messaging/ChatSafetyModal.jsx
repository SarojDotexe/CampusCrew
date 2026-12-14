import React from 'react';
import {
  AlertCircle,
  BadgeIndianRupee,
  FileWarning,
  Flag,
  Lock,
  MapPin,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { Button, Modal } from '../common';

const SAFETY_TIPS = [
  {
    id: 'pin-otp',
    icon: Lock,
    text: 'Never share your UPI PIN, OTP or banking credentials.',
  },
  {
    id: 'qr-links',
    icon: QrCode,
    text: 'Never scan unknown QR codes or click suspicious payment links.',
  },
  {
    id: 'no-advance',
    icon: BadgeIndianRupee,
    text: 'Never pay an advance or send money to an unverified person.',
  },
  {
    id: 'personal-info',
    icon: FileWarning,
    text: 'Do not share unnecessary personal information, identity documents or sensitive photographs.',
  },
  {
    id: 'physical-caution',
    icon: MapPin,
    text: 'Be cautious when arranging physical meetings or exchanging documents and materials.',
  },
  {
    id: 'report-abuse',
    icon: Flag,
    text: 'Report suspicious users or inappropriate behaviour to CampusCrew.',
  },
];

/**
 * Reusable Chat Safety Alert modal ("Tips for a Safe Deal") displayed before entering conversations.
 */
export default function ChatSafetyModal({
  isOpen,
  onClose,
  onConfirm,
  isConfirming = false,
  error = '',
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title={
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span>Tips for a Safe Deal</span>
        </span>
      }
      description="Follow these safety practices while communicating on CampusCrew."
      footer={
        <Button
          type="button"
          variant="primary"
          size="lg"
          className="w-full"
          isLoading={isConfirming}
          onClick={onConfirm}
        >
          Continue to Chat
        </Button>
      }
    >
      <div className="space-y-3">
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <ul className="space-y-2.5">
          {SAFETY_TIPS.map(({ id, icon: Icon, text }) => (
            <li
              key={id}
              className="flex items-start gap-3 rounded-xl border border-navy-100 bg-navy-50/50 px-3.5 py-2.5 dark:border-night-border dark:bg-night-surface"
            >
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-600 shadow-xs border border-navy-100 dark:border-night-border dark:bg-night-card dark:text-brand-400">
                <Icon className="h-4 w-4" />
              </span>
              <p className="text-sm leading-snug text-navy-800 dark:text-slate-200">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
