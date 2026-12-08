import React from 'react';
import { DashboardLayout } from '../../components/layout';
import { TaskMarketplaceView } from '../../components/marketplace';

export default function FreelancerExplorePage() {
  return (
    <DashboardLayout
      title="Explore Student Tasks"
      subtitle="Filter open opportunities by category, budget, and deadline"
    >
      <TaskMarketplaceView />
    </DashboardLayout>
  );
}
