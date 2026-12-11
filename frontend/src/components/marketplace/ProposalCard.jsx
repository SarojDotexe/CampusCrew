import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, GraduationCap, Star, XCircle } from 'lucide-react';
import { Avatar, Badge, Button } from '../common';
import { PROPOSAL_STATUSES, TASK_STATUSES } from '../../utils/constants';
import { formatCurrency, formatDate, getStatusBadgeVariant } from '../../utils/formatters';

/**
 * Reusable ProposalCard supporting both Client review mode and Freelancer tracking mode.
 */
export default function ProposalCard({
  proposal,
  mode = 'client',
  onAccept,
  onReject,
  isProcessing = false,
}) {
  const isPending = proposal.status === PROPOSAL_STATUSES.PENDING;
  const canTakeAction =
    mode === 'client' && isPending && proposal.taskStatus === TASK_STATUSES.OPEN;

  return (
    <article className="card-surface p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {mode === 'client' ? (
          <div className="flex min-w-0 items-start gap-3">
            <Avatar src={proposal.freelancerAvatar} name={proposal.freelancerName} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/freelancers/${proposal.freelancerId}`}
                  className="text-base font-semibold text-navy-900 hover:text-brand-600 transition-colors"
                >
                  {proposal.freelancerName}
                </Link>
                {Number(proposal.freelancerRating) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    {Number(proposal.freelancerRating).toFixed(1)}
                  </span>
                )}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-navy-600">
                <GraduationCap className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                <span className="truncate">{proposal.freelancerCollege}</span>
              </p>
              {proposal.freelancerProgram && (
                <p className="mt-0.5 truncate text-xs text-navy-500">
                  {proposal.freelancerProgram}
                  {proposal.freelancerYear ? ` • ${proposal.freelancerYear}` : ''}
                  {` • ${proposal.freelancerCompleted || 0} completed`}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {proposal.taskCategory && (
                <Badge variant="default" size="sm">
                  {proposal.taskCategory}
                </Badge>
              )}
              <span className="text-xs text-navy-500">
                Submitted {formatDate(proposal.createdAt)}
              </span>
            </div>
            <Link
              to={`/tasks/${proposal.taskId}`}
              className="block text-base font-semibold text-navy-900 hover:text-brand-600 transition-colors"
            >
              {proposal.taskTitle}
            </Link>
            <p className="text-xs text-navy-500">Client: {proposal.clientName}</p>
          </div>
        )}

        <Badge
          variant={getStatusBadgeVariant(proposal.status)}
          size="md"
          dot
          className="w-fit shrink-0"
        >
          {proposal.status}
        </Badge>
      </div>

      {/* Task link in Client mode */}
      {mode === 'client' && (
        <div className="rounded-xl bg-navy-50/80 px-3.5 py-2.5 text-xs text-navy-600 flex flex-wrap items-center justify-between gap-2">
          <span className="truncate">
            For task:{' '}
            <Link
              to={`/tasks/${proposal.taskId}`}
              className="font-semibold text-navy-900 hover:text-brand-600"
            >
              {proposal.taskTitle}
            </Link>
          </span>
          <span className="shrink-0 text-navy-500">
            Task budget: {formatCurrency(proposal.taskBudget)}
          </span>
        </div>
      )}

      {/* Price & Delivery Comparison Strip */}
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-navy-200/70 bg-white p-3.5 sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
            Proposed Price
          </p>
          <p className="mt-0.5 text-base font-bold text-navy-900">
            {formatCurrency(proposal.proposedPrice)}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
            Delivery Time
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-navy-900">
            <Clock className="h-3.5 w-3.5 text-brand-600" />
            {proposal.deliveryDays} {proposal.deliveryDays === 1 ? 'day' : 'days'}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500">
            Submitted On
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-sm font-medium text-navy-700">
            <Calendar className="h-3.5 w-3.5 text-navy-400" />
            {formatDate(proposal.createdAt)}
          </p>
        </div>
      </div>

      {/* Cover Message */}
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">
          Cover Message
        </p>
        <p className="text-sm text-navy-700 leading-relaxed whitespace-pre-line">
          {proposal.coverMessage}
        </p>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-2.5 border-t border-navy-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        {mode === 'client' ? (
          <>
            <Link to={`/freelancers/${proposal.freelancerId}`}>
              <Button variant="outline" size="sm" className="w-full sm:w-auto">
                View Freelancer Profile
              </Button>
            </Link>

            {canTakeAction && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isProcessing}
                  onClick={() => onReject?.(proposal)}
                  leftIcon={<XCircle className="h-4 w-4 text-rose-600" />}
                  className="text-rose-600 border-rose-200 hover:bg-rose-50"
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isProcessing}
                  onClick={() => onAccept?.(proposal)}
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                >
                  Accept Proposal
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <Link to={`/tasks/${proposal.taskId}`}>
              <Button variant="outline" size="sm">
                View Task
              </Button>
            </Link>

            {proposal.status === PROPOSAL_STATUSES.ACCEPTED && (
              <Link to="/freelancer/projects">
                <Button variant="primary" size="sm">
                  Open Active Project
                </Button>
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
