import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Compass } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Button, EmptyState, Loader, Modal } from '../../components/common';
import { ProposalCard } from '../../components/marketplace';
import { ChatSafetyModal } from '../../components/messaging';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { useChatSafetyGate } from '../../hooks/useChatSafetyGate';
import { messageService } from '../../services/messageService';
import { proposalService } from '../../services/proposalService';
import { formatCurrency } from '../../utils/formatters';
import { cn } from '../../utils/cn';

const STATUS_TABS = ['All', 'Pending', 'Accepted', 'Rejected'];

export default function FreelancerProposalsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { acceptedProposalsCount, markProposalsSeen, subscribeToProposals } = useRealtime();

  const [proposals, setProposals] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  const [confirmProposal, setConfirmProposal] = useState(null);
  const [declineProposal, setDeclineProposal] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadProposals = async () => {
    try {
      const list = await proposalService.getProposalsByFreelancer(user.id);
      setProposals(list);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProposals();
    if (acceptedProposalsCount > 0) {
      markProposalsSeen();
    }
    const unsubscribe = subscribeToProposals(() => {
      loadProposals();
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id, acceptedProposalsCount, markProposalsSeen, subscribeToProposals]);

  const counts = useMemo(() => {
    const map = { All: proposals.length, Pending: 0, Accepted: 0, Rejected: 0 };
    proposals.forEach((p) => {
      if (map[p.status] !== undefined) map[p.status] += 1;
    });
    return map;
  }, [proposals]);

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return proposals;
    return proposals.filter((p) => p.status === statusFilter);
  }, [proposals, statusFilter]);

  const {
    isSafetyModalOpen,
    isConfirmingSafety,
    safetyModalError,
    runWithSafetyGate,
    closeSafetyModal,
    confirmSafetyModal,
  } = useChatSafetyGate();

  const handleMessageClient = async (proposal) => {
    await runWithSafetyGate(async () => {
      setIsProcessing(true);
      setFeedback({ type: '', text: '' });
      try {
        const conversation = await messageService.openProposalConversation(proposal.id);
        navigate(`/freelancer/messages?conversationId=${conversation.id}`);
      } catch (err) {
        setFeedback({ type: 'error', text: err.message || 'Unable to open proposal chat.' });
      } finally {
        setIsProcessing(false);
      }
    });
  };

  const handleConfirmAgreement = async () => {
    if (!confirmProposal) return;
    setIsProcessing(true);
    setFeedback({ type: '', text: '' });
    try {
      await proposalService.confirmAgreement(confirmProposal.id);
      await loadProposals();
      setFeedback({
        type: 'success',
        text: `Agreement confirmed for "${confirmProposal.taskTitle}"! Your order is active and full pickup details are now available in Active Projects.`,
      });
      setConfirmProposal(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not confirm agreement.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeclineAgreement = async () => {
    if (!declineProposal) return;
    setIsProcessing(true);
    setFeedback({ type: '', text: '' });
    try {
      await proposalService.declineAgreement(declineProposal.id);
      await loadProposals();
      setFeedback({
        type: 'success',
        text: `You declined the agreement request for "${declineProposal.taskTitle}".`,
      });
      setDeclineProposal(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not decline agreement.' });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <DashboardLayout
      title="My Proposals"
      subtitle="Negotiate with clients, confirm agreements, and track acceptance status"
      action={
        <Link to="/freelancer/explore">
          <Button variant="primary" size="sm" leftIcon={<Compass className="h-4 w-4" />}>
            <span className="hidden sm:inline">Explore Tasks</span>
            <span className="sm:hidden">Explore</span>
          </Button>
        </Link>
      }
    >
      {feedback.text && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border p-4 text-sm',
            feedback.type === 'error'
              ? 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200'
              : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
          )}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            )}
            <span>{feedback.text}</span>
          </div>
          {feedback.type === 'success' && (
            <Link to="/freelancer/projects" className="font-semibold underline shrink-0">
              Open Active Projects
            </Link>
          )}
        </div>
      )}

      {/* Status Tabs */}
      <div className="card-surface p-4 flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={cn(
              'min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors',
              statusFilter === tab
                ? 'bg-navy-900 dark:bg-brand-600 text-white'
                : 'bg-navy-100 dark:bg-night-surface text-navy-700 dark:text-slate-300 hover:bg-navy-200 dark:hover:bg-night-hover'
            )}
          >
            {tab} ({counts[tab] ?? 0})
          </button>
        ))}
      </div>

      {isLoading ? (
        <Loader label="Loading your submitted proposals..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No proposals in this category"
          description="Browse open student tasks and submit a proposal to start winning campus projects."
          action={
            <Link to="/freelancer/explore">
              <Button variant="primary" leftIcon={<Compass className="h-4 w-4" />}>
                Browse Open Tasks
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              mode="freelancer"
              isProcessing={isProcessing}
              onMessage={handleMessageClient}
              onConfirmAgreement={(p) => setConfirmProposal(p)}
              onDeclineAgreement={(p) => setDeclineProposal(p)}
            />
          ))}
        </div>
      )}

      {/* Confirm Physical Agreement Modal */}
      <Modal
        isOpen={Boolean(confirmProposal)}
        onClose={() => !isProcessing && setConfirmProposal(null)}
        title="Confirm Task Agreement?"
        description={confirmProposal?.taskTitle}
        footer={
          <>
            <Button
              variant="outline"
              disabled={isProcessing}
              onClick={() => setConfirmProposal(null)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={isProcessing}
              onClick={handleConfirmAgreement}
            >
              Confirm Agreement
            </Button>
          </>
        }
      >
        {confirmProposal && (
          <div className="space-y-3 text-sm text-navy-600 dark:text-slate-300 leading-relaxed">
            <p>
              You are confirming to complete this physical task for{' '}
              <strong className="text-navy-900 dark:text-night-text">
                {formatCurrency(confirmProposal.agreedPrice ?? confirmProposal.proposedPrice)}
              </strong>{' '}
              with an estimated delivery of{' '}
              <strong className="text-navy-900 dark:text-night-text">{confirmProposal.deliveryDays} days</strong>.
            </p>
            <p className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-3 text-xs text-emerald-900 dark:text-emerald-200">
              Confirming activates the order and unlocks the client&apos;s full pickup address,
              contact phone number, and Google Maps directions.
            </p>
          </div>
        )}
      </Modal>

      {/* Decline Agreement Modal */}
      <Modal
        isOpen={Boolean(declineProposal)}
        onClose={() => !isProcessing && setDeclineProposal(null)}
        title="Decline Agreement Request?"
        description={declineProposal?.taskTitle}
        footer={
          <>
            <Button
              variant="outline"
              disabled={isProcessing}
              onClick={() => setDeclineProposal(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isProcessing}
              onClick={handleDeclineAgreement}
            >
              Decline Agreement
            </Button>
          </>
        }
      >
        <p className="text-sm text-navy-600 dark:text-slate-300 leading-relaxed">
          If you decline, no order will be created, the full pickup address will stay hidden, and
          the client will be free to select another freelancer.
        </p>
      </Modal>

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
