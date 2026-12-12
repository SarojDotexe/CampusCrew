import { useCallback, useRef, useState } from 'react';
import { useAuth } from './useAuth';

/**
 * Coordinates the one-time (per authenticated user) Chat Safety Alert before opening chats,
 * plus on-demand re-viewing of the guidelines.
 */
export function useChatSafetyGate() {
  const { user, acknowledgeChatSafety } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState('');
  const pendingActionRef = useRef(null);

  const runWithSafetyGate = useCallback(
    async (action) => {
      if (user?.hasAcknowledgedChatSafety) {
        return action();
      }
      pendingActionRef.current = action;
      setError('');
      setIsOpen(true);
      return undefined;
    },
    [user?.hasAcknowledgedChatSafety]
  );

  const openSafetyInfo = useCallback(() => {
    pendingActionRef.current = null;
    setError('');
    setIsOpen(true);
  }, []);

  const closeSafetyModal = useCallback(() => {
    if (isConfirming) return;
    pendingActionRef.current = null;
    setError('');
    setIsOpen(false);
  }, [isConfirming]);

  const confirmSafetyModal = useCallback(async () => {
    setError('');
    setIsConfirming(true);
    try {
      if (user && !user.hasAcknowledgedChatSafety) {
        await acknowledgeChatSafety();
      }
      const nextAction = pendingActionRef.current;
      pendingActionRef.current = null;
      setIsOpen(false);
      if (typeof nextAction === 'function') {
        await nextAction();
      }
    } catch (err) {
      setError(err?.message || 'Unable to confirm safety guidelines. Please try again.');
    } finally {
      setIsConfirming(false);
    }
  }, [user, acknowledgeChatSafety]);

  return {
    isSafetyModalOpen: isOpen,
    isConfirmingSafety: isConfirming,
    safetyModalError: error,
    runWithSafetyGate,
    openSafetyInfo,
    closeSafetyModal,
    confirmSafetyModal,
  };
}
