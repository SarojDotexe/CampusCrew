import { PROPOSAL_STATUSES, TASK_STATUSES } from '../utils/constants';
import { getDb, sanitizeUser, saveDb } from './mockDb';

const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Computes dashboard summaries and profile completion for Clients and Freelancers.
 */
export const dashboardService = {
  async getClientOverview(clientId) {
    await delay(180);
    const db = getDb();

    const myTasks = db.tasks
      .filter((t) => t.clientId === clientId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const myTaskIds = new Set(myTasks.map((t) => t.id));
    const receivedProposals = db.proposals
      .filter((p) => myTaskIds.has(p.taskId))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((p) => {
        const task = myTasks.find((t) => t.id === p.taskId);
        return { ...p, taskTitle: task?.title || 'Student Task' };
      });

    const myOrders = db.orders.filter((o) => o.clientId === clientId);
    const completedFromOrders = myOrders.filter((o) => o.status === 'Completed').length;
    const completedFromTasks = myTasks.filter((t) => t.status === TASK_STATUSES.COMPLETED).length;

    const stats = {
      totalTasks: myTasks.length,
      activeTasks: myTasks.filter(
        (t) => t.status === TASK_STATUSES.OPEN || t.status === TASK_STATUSES.IN_PROGRESS || t.status === TASK_STATUSES.SUBMITTED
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
    await delay(180);
    const db = getDb();

    const myProposals = db.proposals
      .filter((p) => p.freelancerId === user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((p) => {
        const task = db.tasks.find((t) => t.id === p.taskId);
        return { ...p, taskTitle: task?.title || 'Student Task' };
      });

    const myOrders = db.orders.filter((o) => o.freelancerId === user.id);
    const activeOrders = myOrders.filter(
      (o) => o.status === 'In Progress' || o.status === 'Submitted'
    );
    const completedOrders = myOrders.filter((o) => o.status === 'Completed');

    const demoEarnings = completedOrders.reduce((sum, o) => sum + (Number(o.agreedPrice) || 0), 0);

    // Recommend open tasks matching freelancer skills first, then newest open tasks
    const freelancerSkills = (user.skills || []).map((s) => s.toLowerCase());
    const openTasks = db.tasks
      .filter((t) => t.status === TASK_STATUSES.OPEN && t.clientId !== user.id)
      .map((task) => {
        const matchScore = (task.requiredSkills || []).filter((skill) =>
          freelancerSkills.some(
            (fs) => fs.includes(skill.toLowerCase()) || skill.toLowerCase().includes(fs)
          )
        ).length;
        return { ...task, matchScore };
      })
      .sort((a, b) => b.matchScore - a.matchScore || new Date(b.createdAt) - new Date(a.createdAt));

    // Calculate profile completion percentage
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
      ...myOrders.slice(0, 2).map((o) => ({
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
        demoEarnings,
      },
      profileCompletion,
      profileChecklist: checklist,
      recommendedTasks: openTasks.slice(0, 4),
      activity,
    };
  },

  async updateUserProfile(userId, updates) {
    await delay(250);
    const db = getDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('User not found.');

    const updatedUser = {
      ...db.users[idx],
      ...updates,
    };

    const nextUsers = [...db.users];
    nextUsers[idx] = updatedUser;
    saveDb({ ...db, users: nextUsers });

    return sanitizeUser(updatedUser);
  },
};
