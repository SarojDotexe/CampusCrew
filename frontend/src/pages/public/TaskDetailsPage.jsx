import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Flag,
  GraduationCap,
  IndianRupee,
  Laptop,
  MapPin,
  MessageSquare,
  Send,
  Star,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout';
import { Avatar, Badge, Button, EmptyState, Loader, Modal } from '../../components/common';
import { PickupPointCard, ReportTargetModal } from '../../components/marketplace';
import { ProposalForm } from '../../components/forms';
import { useAuth } from '../../hooks/useAuth';
import { taskService } from '../../services/taskService';
import { proposalService } from '../../services/proposalService';
import { TASK_STATUSES, USER_ROLES } from '../../utils/constants';
import {
  formatCurrency,
  formatDate,
  formatDeadlineCountdown,
  getStatusBadgeVariant,
} from '../../utils/formatters';

export default function TaskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [task, setTask] = useState(null);
  const [existingProposal, setExistingProposal] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [isSubmittingProposal, setIsSubmittingProposal] = useState(false);
  const [proposalError, setProposalError] = useState('');
  const [proposalSuccess, setProposalSuccess] = useState('');
  const [attachmentNotice, setAttachmentNotice] = useState('');
  const [reportModalOpen, setReportModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadTask() {
      setIsLoading(true);
      setError('');
      try {
        const data = await taskService.getTaskById(id);
        let myBid = null;
        if (user?.role === USER_ROLES.FREELANCER) {
          myBid = await proposalService.getByFreelancerAndTask(user.id, id);
        }
        if (active) {
          setTask(data);
          setExistingProposal(myBid);
        }
      } catch (err) {
        if (active) setError(err.message || 'Task not found.');
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadTask();
    return () => {
      active = false;
    };
  }, [id, user?.id, user?.role]);

  const isOwner = Boolean(user && task && user.id === task.clientId);
  const isFreelancer = user?.role === USER_ROLES.FREELANCER;

  const handleOpenProposalModal = () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/tasks/${id}` } } });
      return;
    }
    setProposalError('');
    setProposalModalOpen(true);
  };

  const handleProposalSubmit = async (values) => {
    setIsSubmittingProposal(true);
    setProposalError('');
    try {
      const created = await proposalService.submitProposal(
        {
          taskId: task.id,
          ...values,
        },
        user
      );
      setExistingProposal(created);
      setTask((prev) => ({
        ...prev,
        proposalCount: (prev.proposalCount || 0) + 1,
      }));
      setProposalModalOpen(false);
      setProposalSuccess('Your proposal has been submitted and added to My Proposals.');
    } catch (err) {
      setProposalError(err.message || 'Unable to submit proposal.');
    } finally {
      setIsSubmittingProposal(false);
    }
  };

  return (
    <PublicLayout>
      <div className="container-app py-6 sm:py-10 space-y-6">
        <div>
          <Link
            to={isFreelancer ? '/freelancer/explore' : '/explore'}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-navy-600 dark:text-night-muted hover:text-brand-600 dark:hover:text-brand-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Explore Tasks</span>
          </Link>
        </div>

        {proposalSuccess && (
          <div
            role="status"
            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>{proposalSuccess}</span>
            </div>
            <Link to="/freelancer/proposals" className="font-semibold text-emerald-800 dark:text-emerald-300 underline">
              View My Proposals
            </Link>
          </div>
        )}

        {isLoading ? (
          <Loader label="Loading task details..." />
        ) : error || !task ? (
          <EmptyState
            title="Task not found"
            description={error || 'This task may have been removed or the link is invalid.'}
            action={
              <Link to="/explore">
                <Button variant="primary">Browse Open Tasks</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Main Specification Column */}
            <div className="space-y-6 lg:col-span-8">
              <section className="card-surface p-5 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{task.category}</Badge>
                    <Badge variant={getStatusBadgeVariant(task.status)} dot>
                      {task.status}
                    </Badge>
                    <Badge variant={task.isPhysicalRequired ? 'warning' : 'info'}>
                      {task.isPhysicalRequired ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          Physical Task
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Laptop className="h-3.5 w-3.5" />
                          Online Task
                        </span>
                      )}
                    </Badge>
                  </div>
                  <span className="text-xs font-medium text-navy-500 dark:text-night-muted">
                    Posted {formatDate(task.createdAt)}
                  </span>
                </div>

                <h1 className="text-2xl font-bold text-navy-900 dark:text-night-text sm:text-3xl">{task.title}</h1>

                <div className="space-y-2 border-t border-navy-100 dark:border-night-border pt-5">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                    Task Description
                  </h2>
                  <p className="whitespace-pre-line text-sm sm:text-base text-navy-700 dark:text-slate-300 leading-relaxed">
                    {task.description}
                  </p>
                </div>

                {task.isPhysicalRequired && (
                  <PickupPointCard
                    isPhysicalRequired={task.isPhysicalRequired}
                    pickupPreview={task.pickupPreview}
                    pickupPoint={task.pickupPoint}
                  />
                )}

                {/* Required Skills */}
                {task.requiredSkills?.length > 0 && (
                  <div className="space-y-2.5 border-t border-navy-100 dark:border-night-border pt-5">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                      Required Skills
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {task.requiredSkills.map((skill) => (
                        <Badge key={skill} variant="default" size="md">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Reference Attachments */}
                <div className="space-y-3 border-t border-navy-100 dark:border-night-border pt-5">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                    Reference Attachments ({task.attachments?.length || 0})
                  </h2>

                  {!task.attachments || task.attachments.length === 0 ? (
                    <p className="text-sm text-navy-500 dark:text-night-muted">No reference files attached.</p>
                  ) : (
                    <ul className="space-y-2">
                      {task.attachments.map((file, idx) => (
                        <li
                          key={`${file.fileName}_${idx}`}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-200 dark:border-night-border bg-navy-50/60 dark:bg-night-surface px-4 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-night-card text-brand-600 dark:text-brand-400 shadow-sm">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-navy-900 dark:text-night-text">
                                {file.fileName}
                              </p>
                              <p className="text-xs text-navy-500 dark:text-night-muted">
                                {file.fileSize || 'Reference file'}
                              </p>
                            </div>
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            leftIcon={<Download className="h-4 w-4" />}
                            onClick={() => {
                              if (file.url) {
                                window.open(file.url, '_blank', 'noopener,noreferrer');
                              } else {
                                setAttachmentNotice(
                                  `"${file.fileName}" has no hosted file URL yet.`
                                );
                              }
                            }}
                          >
                            Preview / Download
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>

            {/* Sidebar Action & Client Profile Column */}
            <aside className="space-y-6 lg:col-span-4">
              {/* Budget, Deadline & Proposal Action */}
              <section className="card-surface p-5 sm:p-6 space-y-5">
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-navy-50 dark:bg-night-surface p-4">
                  <div>
                    <p className="text-xs font-medium text-navy-500 dark:text-night-muted">Budget</p>
                    <p className="mt-1 flex items-center gap-1 text-xl font-bold text-navy-900 dark:text-night-text">
                      <IndianRupee className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                      {formatCurrency(task.budget).replace('₹', '')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-navy-500 dark:text-night-muted">Proposals</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xl font-bold text-navy-900 dark:text-night-text">
                      <MessageSquare className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                      {task.proposalCount || 0}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-navy-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                      Target Deadline
                    </span>
                    <span className="font-semibold text-navy-900 dark:text-night-text">{formatDate(task.deadline)}</span>
                  </div>
                  <p className="text-right text-xs font-medium text-brand-600 dark:text-brand-400">
                    {formatDeadlineCountdown(task.deadline)}
                  </p>
                </div>

                {isOwner ? (
                  <div className="space-y-2.5 border-t border-navy-100 dark:border-night-border pt-4">
                    <p className="text-xs text-navy-500 dark:text-night-muted">
                      You are the client who posted this task.
                    </p>
                    <Link to={`/client/proposals?taskId=${task.id}`} className="block">
                      <Button variant="navy" fullWidth>
                        Manage Proposals ({task.proposalCount || 0})
                      </Button>
                    </Link>
                  </div>
                ) : existingProposal ? (
                  <div className="space-y-3 border-t border-navy-100 dark:border-night-border pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                        Your Submitted Proposal
                      </span>
                      <Badge variant={getStatusBadgeVariant(existingProposal.status)} dot>
                        {existingProposal.status}
                      </Badge>
                    </div>
                    <div className="rounded-xl border border-navy-200 dark:border-night-border bg-navy-50/70 dark:bg-night-surface p-3.5 space-y-1.5 text-xs text-navy-700 dark:text-slate-300">
                      <div className="flex items-center justify-between font-semibold text-navy-900 dark:text-night-text">
                        <span>{formatCurrency(existingProposal.proposedPrice)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                          {existingProposal.deliveryDays} days
                        </span>
                      </div>
                      <p className="line-clamp-3 text-navy-600 dark:text-night-muted">{existingProposal.coverMessage}</p>
                    </div>
                    <Link to="/freelancer/proposals" className="block">
                      <Button variant="outline" size="sm" fullWidth>
                        View in My Proposals
                      </Button>
                    </Link>
                  </div>
                ) : task.status !== TASK_STATUSES.OPEN ? (
                  <div className="rounded-xl border border-navy-200 dark:border-night-border bg-navy-50 dark:bg-night-surface p-3.5 text-center text-xs font-medium text-navy-600 dark:text-night-muted">
                    This task is currently {task.status} and no longer accepting proposals.
                  </div>
                ) : isAuthenticated && !isFreelancer ? (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                    You are signed in as a Client. Sign in with a Freelancer account to submit a
                    proposal.
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={handleOpenProposalModal}
                    leftIcon={<Send className="h-4 w-4" />}
                  >
                    {isAuthenticated ? 'Submit Proposal' : 'Login to Submit Proposal'}
                  </Button>
                )}

                {isAuthenticated && !isOwner && user?.role !== USER_ROLES.ADMIN && (
                  <div className="border-t border-navy-100 dark:border-night-border pt-3">
                    <button
                      type="button"
                      onClick={() => setReportModalOpen(true)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-navy-500 hover:bg-navy-100 hover:text-rose-600 dark:text-night-muted dark:hover:bg-night-hover dark:hover:text-rose-400 transition-colors"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>Report Task</span>
                    </button>
                  </div>
                )}
              </section>

              {/* Client Profile Card */}
              <section className="card-surface p-5 sm:p-6 space-y-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
                  About the Client
                </h2>
                <Link
                  to={`/clients/${task.clientId}`}
                  className="flex items-center gap-3 rounded-xl p-1 -m-1 hover:bg-navy-50 dark:hover:bg-night-hover transition-colors"
                >
                  <Avatar
                    src={task.clientProfile?.avatar || task.clientAvatar}
                    name={task.clientProfile?.fullName || task.clientName}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-navy-900 dark:text-night-text hover:text-brand-600 dark:hover:text-brand-400">
                      {task.clientProfile?.fullName || task.clientName}
                    </p>
                    {(task.clientProfile?.college || task.clientCollege) && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-navy-600 dark:text-slate-300">
                        <GraduationCap className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
                        <span className="truncate">
                          {task.clientProfile?.college || task.clientCollege}
                        </span>
                      </p>
                    )}
                    {task.clientProfile?.program && (
                      <p className="mt-0.5 truncate text-xs text-navy-500 dark:text-night-muted">
                        {task.clientProfile.program}{' '}
                        {task.clientProfile.academicYear
                          ? `• ${task.clientProfile.academicYear}`
                          : ''}
                      </p>
                    )}
                  </div>
                </Link>
                {task.clientProfile?.bio && (
                  <p className="text-xs sm:text-sm text-navy-600 dark:text-night-muted leading-relaxed">
                    {task.clientProfile.bio}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-navy-50 dark:bg-night-surface p-3 text-center">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                      Client Rating
                    </p>
                    <p className="mt-0.5 flex items-center justify-center gap-1 text-sm font-bold text-navy-900 dark:text-night-text">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {Number(task.clientRatingCount ?? task.clientProfile?.ratingCount ?? 0) > 0
                        ? `${Number(task.clientRatingAvg ?? task.clientProfile?.ratingAvg ?? 0).toFixed(1)} (${Number(
                            task.clientRatingCount ?? task.clientProfile?.ratingCount ?? 0
                          )})`
                        : 'New'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
                      Completed
                    </p>
                    <p className="mt-0.5 flex items-center justify-center gap-1 text-sm font-bold text-navy-900 dark:text-night-text">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      {Number(task.clientCompletedProjects ?? task.clientProfile?.completedProjects ?? 0)}
                    </p>
                  </div>
                </div>

                <Link
                  to={`/clients/${task.clientId}`}
                  className="inline-flex text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                >
                  View Client Profile &amp; Reviews &rarr;
                </Link>
              </section>
            </aside>
          </div>
        )}
      </div>

      {/* Proposal Submission Modal */}
      <Modal
        isOpen={proposalModalOpen}
        onClose={() => setProposalModalOpen(false)}
        title="Submit a Proposal"
        description={task?.title}
        size="lg"
      >
        <div className="space-y-4">
          {proposalError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 p-3.5 text-sm text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{proposalError}</span>
            </div>
          )}

          <ProposalForm
            taskBudget={task?.budget}
            onSubmit={handleProposalSubmit}
            onCancel={() => setProposalModalOpen(false)}
            isSubmitting={isSubmittingProposal}
          />
        </div>
      </Modal>

      {/* Demo Attachment Notice Modal */}
      <Modal
        isOpen={Boolean(attachmentNotice)}
        onClose={() => setAttachmentNotice('')}
        title="Attachment Preview (Prototype)"
        footer={
          <Button variant="primary" onClick={() => setAttachmentNotice('')}>
            Close
          </Button>
        }
      >
        <p className="text-sm text-navy-600 dark:text-slate-300 leading-relaxed">{attachmentNotice}</p>
      </Modal>
      <ReportTargetModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        targetType="task"
        targetId={task?.id}
        targetLabel={task?.title}
      />
    </PublicLayout>
  );
}
