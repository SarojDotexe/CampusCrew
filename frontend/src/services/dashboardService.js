import { PROPOSAL_STATUSES, TASK_STATUSES } from '../utils/constants';
import { authService } from './authService';
import { orderService } from './orderService';
import { proposalService } from './proposalService';
import { taskService } from './taskService';

export const dashboardService = {
  async getClientOverview() {
    const [myTasks, receivedProposals, { orders }] = await Promise.all([
      taskService.getTasksByClient(),
      proposalService.getProposalsForClient(),
      orderService.getMyOrdersWithSummary(),
    ]);

    const completedFromOrders = orders.filter((o) => o.status === TASK_STATUSES.COMPLETED).length;
    const completedFromTasks = myTasks.filter((t) => t.status === TASK_STATUSES.COMPLETED).length;

    const stats = {
      totalTasks: myTasks.length,
      activeTasks: myTasks.filter(
        (t) =>
          t.status === TASK_STATUSES.OPEN ||
          t.status === TASK_STATUSES.IN_PROGRESS ||
          t.status === TASK_STATUSES.SUBMITTED
      ).length,
      completedTasks: Math.max(completedFromTasks, completedFromOrders),
      pendingProposals: receivedProposals.filter((p) => p.status === PROPOSAL_STATUSES.PENDING)
        .length,
    };

    const activity = [
      ...myTasks.slice(0, 3).map((t) => ({
        id: `act_task_${t.id}`,
        title: `Posted "${t.title}"`,
        meta: `${t.category} • Status: ${t.status}`,
        timestamp: t.createdAt,
        badge: t.status,
      })),
      ...receivedProposals.slice(0, 3).map((p) => ({
        id: `act_prop_${p.id}`,
        title: `New proposal from ${p.freelancerName}`,
        meta: `For "${p.taskTitle}"`,
        timestamp: p.createdAt,
        badge: p.status,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 5);

    return {
      stats,
      recentTasks: myTasks.slice(0, 4),
      recentProposals: receivedProposals.slice(0, 4),
      activity,
    };
  },

  async getFreelancerOverview(user) {
    const [myProposals, { orders, summary }, openTasks] = await Promise.all([
      proposalService.getProposalsByFreelancer(),
      orderService.getMyOrdersWithSummary(),
      taskService.getMarketplaceTasks({ limit: 8 }),
    ]);

    const activeOrders = orders.filter(
      (o) => o.status === TASK_STATUSES.IN_PROGRESS || o.status === TASK_STATUSES.SUBMITTED
    );
    const completedOrders = orders.filter((o) => o.status === TASK_STATUSES.COMPLETED);

    const freelancerSkills = (user.skills || []).map((s) => s.toLowerCase());
    const recommendedTasks = openTasks
      .filter((t) => t.clientId !== user.id)
      .map((task) => {
        const matchScore = (task.requiredSkills || []).filter((skill) =>
          freelancerSkills.some(
            (fs) => fs.includes(skill.toLowerCase()) || skill.toLowerCase().includes(fs)
          )
        ).length;
        return { ...task, matchScore };
      })
      .sort((a, b) => b.matchScore - a.matchScore || new Date(b.createdAt) - new Date(a.createdAt));

    const checklist = [
      { label: 'Full Name', done: Boolean(user.fullName?.trim()) },
      { label: 'College Name', done: Boolean(user.college?.trim()) },
      { label: 'Program & Year', done: Boolean(user.program?.trim() && user.academicYear?.trim()) },
      { label: 'Skills Listed', done: Boolean(user.skills?.length > 0) },
      { label: 'Short Biography', done: Boolean(user.bio?.trim()?.length >= 20) },
    ];
    const completedChecks = checklist.filter((item) => item.done).length;
    const profileCompletion = Math.round((completedChecks / checklist.length) * 100);

    const activity = [
      ...myProposals.slice(0, 3).map((p) => ({
        id: `act_fp_${p.id}`,
        title: `Submitted proposal for "${p.taskTitle}"`,
        meta: `Proposed ₹${p.proposedPrice} • ${p.deliveryDays} days`,
        timestamp: p.createdAt,
        badge: p.status,
      })),
      ...orders.slice(0, 2).map((o) => ({
        id: `act_fo_${o.id}`,
        title: `${o.status}: "${o.taskTitle}"`,
        meta: `Client: ${o.clientName}`,
        timestamp: o.completedAt || o.createdAt,
        badge: o.status,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 5);

    return {
      stats: {
        totalProposals: myProposals.length,
        activeProjects: activeOrders.length,
        completedProjects: Math.max(completedOrders.length, user.completedProjects || 0),
        estimatedEarnings:
          summary?.totalAgreed ??
          completedOrders.reduce((sum, o) => sum + Number(o.agreedPrice || 0), 0),
      },
      profileCompletion,
      profileChecklist: checklist,
      recommendedTasks: recommendedTasks.slice(0, 4),
      activity,
    };
  },

  async updateUserProfile(_userId, updates) {
    return authService.updateProfile(updates);
  },
};
