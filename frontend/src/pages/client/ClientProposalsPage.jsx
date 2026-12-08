import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Button, EmptyState, Loader, Modal, Select } from '../../components/common';
import { ProposalCard } from '../../components/marketplace';
import { useAuth } from '../../hooks/useAuth';
import { proposalService } from '../../services/proposalService';
import { taskService } from '../../services/taskService';
import { formatCurrency } from '../../utils/formatters';
import { cn } from '../../utils/cn';

const STATUS_TABS = ['All', 'Pending', 'Accepted', 'Rejected'];

export default function ClientProposalsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [proposals, setProposals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedTaskId, setSelectedTaskId] = useState(searchParams.get('taskId') || 'all');
  const [statusFilter, setStatusFilter] = useState('All');

  const [confirmAcceptProposal, setConfirmAcceptProposal] = useState(null);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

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

  const handleConfirmAccept = async () => {
    if (!confirmAcceptProposal) return;
    setIsProcessing(true);
    setFeedback({ type: '', text: '' });
    try {
      await proposalService.acceptProposal(confirmAcceptProposal.id, user);
      await loadData();
      setFeedback({
        type: 'success',
        text: `Accepted ${confirmAcceptProposal.freelancerName}'s proposal! An active project order and messaging conversation were created, and other pending bids for this task were closed.`,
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

  return (
    <DashboardLayout
      title="Received Proposals"
      subtitle="Compare prices, delivery timelines, and select a student freelancer"
    >
      {feedback.text && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border p-4 text-sm',
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          )}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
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
                    ? 'bg-navy-900 text-white'
                    : 'bg-navy-100 text-navy-700 hover:bg-navy-200'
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
              onAccept={(p) => setConfirmAcceptProposal(p)}
              onReject={handleReject}
            />
          ))}
        </div>
      )}

      {/* Accept Proposal Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmAcceptProposal)}
        onClose={() => !isProcessing && setConfirmAcceptProposal(null)}
        title="Accept This Proposal?"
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
              Confirm &amp; Start Project
            </Button>
          </>
        }
      >
        {confirmAcceptProposal && (
          <div className="space-y-3 text-sm text-navy-600 leading-relaxed">
            <p>
              You are about to hire{' '}
              <strong className="text-navy-900">{confirmAcceptProposal.freelancerName}</strong> for{' '}
              <strong className="text-navy-900">
                {formatCurrency(confirmAcceptProposal.proposedPrice)}
              </strong>{' '}
              with an estimated delivery of{' '}
              <strong className="text-navy-900">
                {confirmAcceptProposal.deliveryDays} days
              </strong>
              .
            </p>
            <p className="rounded-xl bg-navy-50 p-3 text-xs text-navy-600">
              Accepting creates an active project order, unlocks direct messaging, marks the task{' '}
              <strong>In Progress</strong>, and automatically rejects any other pending proposals
              for this task.
            </p>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
