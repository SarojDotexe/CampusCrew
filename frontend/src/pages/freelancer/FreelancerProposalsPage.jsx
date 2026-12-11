import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { Button, EmptyState, Loader } from '../../components/common';
import { ProposalCard } from '../../components/marketplace';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../hooks/useAuth';
import { proposalService } from '../../services/proposalService';
import { cn } from '../../utils/cn';

const STATUS_TABS = ['All', 'Pending', 'Accepted', 'Rejected'];

export default function FreelancerProposalsPage() {
  const { user } = useAuth();
  const { acceptedProposalsCount, markProposalsSeen, subscribeToProposals } = useRealtime();
  const [proposals, setProposals] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    let active = true;
    async function loadProposals() {
      try {
        const list = await proposalService.getProposalsByFreelancer(user.id);
        if (active) setProposals(list);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadProposals();
    if (acceptedProposalsCount > 0) {
      markProposalsSeen();
    }
    const unsubscribe = subscribeToProposals(() => {
      loadProposals();
    });
    return () => {
      active = false;
      unsubscribe();
    };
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

  return (
    <DashboardLayout
      title="My Proposals"
      subtitle="Track every bid you’ve submitted and view acceptance status"
      action={
        <Link to="/freelancer/explore">
          <Button variant="primary" size="sm" leftIcon={<Compass className="h-4 w-4" />}>
            <span className="hidden sm:inline">Explore Tasks</span>
            <span className="sm:hidden">Explore</span>
          </Button>
        </Link>
      }
    >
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
                ? 'bg-navy-900 text-white'
                : 'bg-navy-100 text-navy-700 hover:bg-navy-200'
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
            <ProposalCard key={proposal.id} proposal={proposal} mode="freelancer" />
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
