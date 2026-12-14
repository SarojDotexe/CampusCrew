import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, IndianRupee } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Button, EmptyState, Input, Loader, Modal, Select } from '../../components/common';
import { ProposalCard } from '../../components/marketplace';
import { ChatSafetyModal } from '../../components/messaging';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { useChatSafetyGate } from '../../hooks/useChatSafetyGate';
import { messageService } from '../../services/messageService';
import { proposalService } from '../../services/proposalService';
import { taskService } from '../../services/taskService';
import { formatCurrency } from '../../utils/formatters';
import { cn } from '../../utils/cn';

const STATUS_TABS = ['All', 'Pending', 'Accepted', 'Rejected'];

export default function ClientProposalsPage() {
  const { user } = useAuth();
  const { subscribeToProposals } = useRealtime();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [proposals, setProposals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedTaskId, setSelectedTaskId] = useState(searchParams.get('taskId') || 'all');
  const [statusFilter, setStatusFilter] = useState('All');

  const [confirmAcceptProposal, setConfirmAcceptProposal] = useState(null);
  const [agreedPriceInput, setAgreedPriceInput] = useState('');
  const [modalError, setModalError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [proposalList, clientTasks] = await Promise.all([
        proposalService.getProposalsForClient(user.id),
        taskService.getTasksByClient(user.id),
      ]);
      setProposals(proposalList);
      setTasks(clientTasks);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const unsubscribe = subscribeToProposals(() => {
      loadData();
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id, subscribeToProposals]);

  const taskFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'All My Tasks' },
      ...tasks.map((t) => ({ value: t.id, label: t.title })),
    ],
    [tasks]
  );

  const filteredProposals = useMemo(() => {
    return proposals.filter((p) => {
      const matchesTask = selectedTaskId === 'all' || p.taskId === selectedTaskId;
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      return matchesTask && matchesStatus;
    });
  }, [proposals, selectedTaskId, statusFilter]);

  const handleTaskFilterChange = (e) => {
    const val = e.target.value;
    setSelectedTaskId(val);
    if (val === 'all') {
      searchParams.delete('taskId');
    } else {
      searchParams.set('taskId', val);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const openAcceptModal = (proposal) => {
    setConfirmAcceptProposal(proposal);
    setAgreedPriceInput(String(proposal.proposedPrice ?? ''));
    setModalError('');
  };

  const handleConfirmAccept = async () => {
    if (!confirmAcceptProposal) return;

    const finalNum = Number(agreedPriceInput);
    if (!agreedPriceInput || Number.isNaN(finalNum) || finalNum < 100) {
      setModalError('Enter a valid final agreed price of at least ₹100.');
      return;
    }

    setIsProcessing(true);
    setModalError('');
    setFeedback({ type: '', text: '' });
    try {
      const result = await proposalService.acceptProposal(confirmAcceptProposal.id, finalNum);
      await loadData();
      setFeedback({
        type: 'success',
        text: result.requiresFreelancerConfirmation
          ? `Confirmation request sent to ${confirmAcceptProposal.freelancerName} for ${formatCurrency(finalNum)}. Full pickup details stay private until they confirm.`
          : `Accepted ${confirmAcceptProposal.freelancerName}'s proposal for ${formatCurrency(finalNum)}! An active order and conversation are ready.`,
      });
      setConfirmAcceptProposal(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not accept proposal.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (proposal) => {
    setIsProcessing(true);
    setFeedback({ type: '', text: '' });
    try {
      await proposalService.rejectProposal(proposal.id, user);
      await loadData();
      setFeedback({
        type: 'success',
        text: `Rejected proposal from ${proposal.freelancerName}.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not reject proposal.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const {
    isSafetyModalOpen,
    isConfirmingSafety,
    safetyModalError,
    runWithSafetyGate,
    closeSafetyModal,
    confirmSafetyModal,
  } = useChatSafetyGate();

  const handleMessageFreelancer = async (proposal) => {
    await runWithSafetyGate(async () => {
      setIsProcessing(true);
      setFeedback({ type: '', text: '' });
      try {
        const conversation = await messageService.openProposalConversation(proposal.id);
        navigate(`/client/messages?conversationId=${conversation.id}`);
      } catch (err) {
        setFeedback({ type: 'error', text: err.message || 'Unable to open proposal chat.' });
      } finally {
        setIsProcessing(false);
      }
    });
  };

  return (
    <DashboardLayout
      title="Received Proposals"
      subtitle="Negotiate details via chat, record the agreed price, and select a freelancer"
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
            <Link to="/client/messages" className="font-semibold underline shrink-0">
              Go to Messages
            </Link>
          )}
        </div>
      )}

      {/* Filters */}
      <section className="card-surface p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-end">
          <Select
            label="Filter by Task"
            value={selectedTaskId}
            onChange={handleTaskFilterChange}
            options={taskFilterOptions}
            placeholder=""
          />

          <div className="flex flex-wrap gap-2">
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
                {tab}
              </button>
            ))}
          </div>
        </div>
      </section>

      {isLoading ? (
        <Loader label="Loading received proposals..." />
      ) : filteredProposals.length === 0 ? (
        <EmptyState
          title="No proposals match your filter"
          description="Proposals submitted by student freelancers on your tasks will appear here for comparison."
          action={
            <Link to="/client/tasks/create">
              <Button variant="primary">Post a New Task</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredProposals.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              mode="client"
              isProcessing={isProcessing}
              onAccept={openAcceptModal}
              onReject={handleReject}
              onMessage={handleMessageFreelancer}
            />
          ))}
        </div>
      )}

      {/* Accept Proposal Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmAcceptProposal)}
        onClose={() => !isProcessing && setConfirmAcceptProposal(null)}
        title={
          confirmAcceptProposal?.taskIsPhysicalRequired
            ? 'Send Agreement Confirmation Request?'
            : 'Accept This Proposal?'
        }
        description={confirmAcceptProposal?.taskTitle}
        footer={
          <>
            <Button
              variant="outline"
              disabled={isProcessing}
              onClick={() => setConfirmAcceptProposal(null)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={isProcessing}
              onClick={handleConfirmAccept}
            >
              {confirmAcceptProposal?.taskIsPhysicalRequired
                ? 'Send Confirmation Request'
                : 'Confirm & Start Project'}
            </Button>
          </>
        }
      >
        {confirmAcceptProposal && (
          <div className="space-y-4 text-sm text-navy-600 dark:text-slate-300 leading-relaxed">
            <p>
              Selected freelancer:{' '}
              <strong className="text-navy-900 dark:text-night-text">{confirmAcceptProposal.freelancerName}</strong>{' '}
              (Original quote: <strong>{formatCurrency(confirmAcceptProposal.proposedPrice)}</strong>
              , Delivery: <strong>{confirmAcceptProposal.deliveryDays} days</strong>).
            </p>

            <Input
              label="Final Agreed Price (₹ INR)"
              type="number"
              inputMode="numeric"
              min="100"
              value={agreedPriceInput}
              onChange={(e) => {
                setAgreedPriceInput(e.target.value);
                if (modalError) setModalError('');
              }}
              error={modalError}
              leftIcon={<IndianRupee className="h-4 w-4" />}
              helperText="Keep the original quote or update this if you negotiated a different final price in chat."
              required
            />

            {confirmAcceptProposal.taskIsPhysicalRequired ? (
              <p className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                <strong>Physical Task Mutual Agreement:</strong>{' '}
                {confirmAcceptProposal.freelancerName} will review the final agreed price and
                approximate pickup area first. Your full pickup address and phone number are shared{' '}
                <strong>only after they confirm</strong>.
              </p>
            ) : (
              <p className="rounded-xl bg-navy-50 dark:bg-night-surface p-3 text-xs text-navy-600 dark:text-slate-300">
                Accepting creates an active project order, activates direct messaging, marks the task{' '}
                <strong>In Progress</strong>, and rejects any other pending proposals for this task.
              </p>
            )}
          </div>
        )}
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
