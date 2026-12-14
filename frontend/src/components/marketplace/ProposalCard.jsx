import React from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Laptop,
  MapPin,
  MessageSquare,
  Star,
  XCircle,
} from 'lucide-react';
import { Avatar, Badge, Button } from '../common';
import { PROPOSAL_STATUSES, TASK_STATUSES } from '../../utils/constants';
import { formatCurrency, formatDate, getStatusBadgeVariant } from '../../utils/formatters';
import { buildApproximateMapsUrl } from '../../utils/maps';

/**
 * Reusable ProposalCard supporting Client review/negotiation and Freelancer mutual confirmation.
 */
export default function ProposalCard({
  proposal,
  mode = 'client',
  onAccept,
  onReject,
  onMessage,
  onConfirmAgreement,
  onDeclineAgreement,
  isProcessing = false,
}) {
  const isPending = proposal.status === PROPOSAL_STATUSES.PENDING;
  const isAwaitingFreelancer = proposal.agreementStatus === 'Pending Freelancer Confirmation';
  const isAgreementDeclined = proposal.agreementStatus === 'Declined';
  const canTakeAction =
    mode === 'client' &&
    isPending &&
    proposal.taskStatus === TASK_STATUSES.OPEN &&
    !isAwaitingFreelancer;

  const hasNegotiatedPrice =
    proposal.negotiatedPrice !== null &&
    proposal.negotiatedPrice !== undefined &&
    Number(proposal.negotiatedPrice) !== Number(proposal.proposedPrice);

  const approxMapUrl = buildApproximateMapsUrl(proposal.taskPickupPreview);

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
                  className="text-base font-semibold text-navy-900 dark:text-night-text hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  {proposal.freelancerName}
                </Link>
                {Number(proposal.freelancerRating) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    {Number(proposal.freelancerRating).toFixed(1)}
                  </span>
                )}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-navy-600 dark:text-slate-300">
                <GraduationCap className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
                <span className="truncate">{proposal.freelancerCollege}</span>
              </p>
              {proposal.freelancerProgram && (
                <p className="mt-0.5 truncate text-xs text-navy-500 dark:text-night-muted">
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
              <Badge variant={proposal.taskIsPhysicalRequired ? 'warning' : 'info'} size="sm">
                {proposal.taskIsPhysicalRequired ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    Physical Task
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Laptop className="h-3 w-3" />
                    Online Task
                  </span>
                )}
              </Badge>
              <span className="text-xs text-navy-500 dark:text-night-muted">
                Submitted {formatDate(proposal.createdAt)}
              </span>
            </div>
            <Link
              to={`/tasks/${proposal.taskId}`}
              className="block text-base font-semibold text-navy-900 dark:text-night-text hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
            >
              {proposal.taskTitle}
            </Link>
            {proposal.clientId && (
              <Link
                to={`/clients/${proposal.clientId}`}
                className="text-xs text-brand-600 dark:text-brand-400 hover:underline inline-block"
              >
                View Client Profile
              </Link>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {isAwaitingFreelancer ? (
            <Badge variant="warning" size="md" dot>
              Awaiting Confirmation
            </Badge>
          ) : isAgreementDeclined ? (
            <Badge variant="danger" size="md" dot>
              Agreement Declined
            </Badge>
          ) : (
            <Badge variant={getStatusBadgeVariant(proposal.status)} size="md" dot>
              {proposal.status}
            </Badge>
          )}
        </div>
      </div>

      {/* Task link in Client mode */}
      {mode === 'client' && (
        <div className="rounded-xl bg-navy-50/80 dark:bg-night-surface px-3.5 py-2.5 text-xs text-navy-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span className="flex flex-wrap items-center gap-2 truncate">
            <span>
              For task:{' '}
              <Link
                to={`/tasks/${proposal.taskId}`}
                className="font-semibold text-navy-900 dark:text-night-text hover:text-brand-600 dark:hover:text-brand-400"
              >
                {proposal.taskTitle}
              </Link>
            </span>
            <Badge variant={proposal.taskIsPhysicalRequired ? 'warning' : 'info'} size="sm">
              {proposal.taskIsPhysicalRequired ? 'Physical Task' : 'Online Task'}
            </Badge>
          </span>
          <span className="shrink-0 text-navy-500 dark:text-night-muted">
            Task budget: {formatCurrency(proposal.taskBudget)}
          </span>
        </div>
      )}

      {/* Price & Delivery Comparison Strip */}
      <div
        className={`grid grid-cols-2 gap-3 rounded-xl border border-navy-200/70 dark:border-night-border bg-white dark:bg-night-surface p-3.5 ${
          hasNegotiatedPrice ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
        }`}
      >
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
            Proposed Price
          </p>
          <p className="mt-0.5 text-base font-bold text-navy-900 dark:text-night-text">
            {formatCurrency(proposal.proposedPrice)}
          </p>
        </div>

        {hasNegotiatedPrice && (
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Agreed Price
            </p>
            <p className="mt-0.5 text-base font-bold text-emerald-700 dark:text-emerald-400">
              {formatCurrency(proposal.agreedPrice)}
            </p>
          </div>
        )}

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
            Delivery Time
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-navy-900 dark:text-night-text">
            <Clock className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
            {proposal.deliveryDays} {proposal.deliveryDays === 1 ? 'day' : 'days'}
          </p>
        </div>

        <div className={hasNegotiatedPrice ? 'col-span-2 sm:col-span-1' : 'col-span-2 sm:col-span-1'}>
          <p className="text-[11px] font-medium uppercase tracking-wider text-navy-500 dark:text-night-muted">
            Submitted On
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-sm font-medium text-navy-700 dark:text-slate-300">
            <Calendar className="h-3.5 w-3.5 text-navy-400 dark:text-slate-400" />
            {formatDate(proposal.createdAt)}
          </p>
        </div>
      </div>

      {/* Cover Message */}
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-500 dark:text-night-muted">
          Cover Message
        </p>
        <p className="text-sm text-navy-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
          {proposal.coverMessage}
        </p>
      </div>

      {/* Freelancer Mutual Confirmation Prompt (Physical Tasks) */}
      {mode === 'freelancer' && isAwaitingFreelancer && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 p-4 space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-bold text-amber-950 dark:text-amber-200">
              Agreement Confirmation Requested
            </p>
            <p className="text-xs text-amber-900 dark:text-amber-200/90 leading-relaxed">
              The client selected your proposal for{' '}
              <strong>{formatCurrency(proposal.agreedPrice ?? proposal.proposedPrice)}</strong>
              {proposal.taskDeadline ? ` (Deadline: ${formatDate(proposal.taskDeadline)})` : ''}.
              Confirm this physical task agreement to activate the order and unlock the full pickup
              address and client phone number.
            </p>
          </div>

          {proposal.taskPickupPreview && (
            <div className="flex flex-col gap-2 rounded-lg border border-amber-200 dark:border-amber-500/25 bg-white dark:bg-night-card p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-navy-900 dark:text-night-text">
                  Approximate Pickup: {proposal.taskPickupPreview.locationName}
                </p>
                <p className="text-navy-600 dark:text-night-muted">
                  {[proposal.taskPickupPreview.city, proposal.taskPickupPreview.state]
                    .filter(Boolean)
                    .join(', ')}
                  {proposal.taskPickupPreview.pinCode ? ` – ${proposal.taskPickupPreview.pinCode}` : ''}
                </p>
              </div>
              {approxMapUrl && (
                <a href={approxMapUrl} target="_blank" rel="noopener noreferrer">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
                  >
                    View Approximate Location
                  </Button>
                </a>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isProcessing}
              onClick={() => onDeclineAgreement?.(proposal)}
              leftIcon={<XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
              className="border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              Decline Agreement
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isProcessing}
              onClick={() => onConfirmAgreement?.(proposal)}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Confirm Agreement
            </Button>
          </div>
        </div>
      )}

      {/* Client Pending Confirmation Notice */}
      {mode === 'client' && isAwaitingFreelancer && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          Waiting for <strong>{proposal.freelancerName}</strong> to confirm the agreement (
          <strong>{formatCurrency(proposal.agreedPrice ?? proposal.proposedPrice)}</strong>). Your
          full pickup address and phone remain private until they confirm.
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-2.5 border-t border-navy-100 dark:border-night-border pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        {mode === 'client' ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Link to={`/freelancers/${proposal.freelancerId}`}>
                <Button variant="outline" size="sm">
                  View Freelancer Profile
                </Button>
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isProcessing}
                onClick={() => onMessage?.(proposal)}
                leftIcon={<MessageSquare className="h-4 w-4" />}
              >
                Message
              </Button>
            </div>

            {canTakeAction && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isProcessing}
                  onClick={() => onReject?.(proposal)}
                  leftIcon={<XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
                  className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-500/10"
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
            <div className="flex flex-wrap gap-2">
              <Link to={`/tasks/${proposal.taskId}`}>
                <Button variant="outline" size="sm">
                  View Task
                </Button>
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isProcessing}
                onClick={() => onMessage?.(proposal)}
                leftIcon={<MessageSquare className="h-4 w-4" />}
              >
                Message Client
              </Button>
            </div>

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
