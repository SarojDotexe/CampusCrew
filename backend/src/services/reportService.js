import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Order } from '../models/Order.js';
import { Report } from '../models/Report.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

async function resolveTargetForUserReport(targetType, targetId, reporterId) {
  if (targetType === 'user') {
    if (String(targetId) === String(reporterId)) {
      throw new AppError('You cannot report your own account.', 400, 'SELF_REPORT_NOT_ALLOWED');
    }
    const targetUser = await User.findById(targetId);
    if (!targetUser || targetUser.role === 'admin') {
      throw new AppError('Reported user was not found.', 404, 'REPORT_TARGET_NOT_FOUND');
    }
    return { targetUserId: targetUser._id };
  }

  if (targetType === 'task') {
    const task = await Task.findById(targetId);
    if (!task) {
      throw new AppError('Reported task was not found.', 404, 'REPORT_TARGET_NOT_FOUND');
    }
    if (String(task.clientId) === String(reporterId)) {
      throw new AppError('You cannot report your own task.', 400, 'SELF_REPORT_NOT_ALLOWED');
    }
    return { targetUserId: task.clientId };
  }

  if (targetType === 'order') {
    const order = await Order.findById(targetId);
    if (!order) {
      throw new AppError('Reported order was not found.', 404, 'REPORT_TARGET_NOT_FOUND');
    }
    const clientId = String(order.clientId?._id || order.clientId);
    const freelancerId = String(order.freelancerId?._id || order.freelancerId);
    if (clientId !== String(reporterId) && freelancerId !== String(reporterId)) {
      throw new AppError(
        'Only participants of this order can submit an order report.',
        403,
        'FORBIDDEN'
      );
    }
    return {
      targetUserId: clientId === String(reporterId) ? order.freelancerId : order.clientId,
    };
  }

  if (targetType === 'message') {
    const message = await Message.findById(targetId);
    if (!message) {
      throw new AppError('Reported message was not found.', 404, 'REPORT_TARGET_NOT_FOUND');
    }
    if (String(message.senderId) === String(reporterId)) {
      throw new AppError('You cannot report your own message.', 400, 'SELF_REPORT_NOT_ALLOWED');
    }
    const conversation = await Conversation.findById(message.conversationId);
    const isParticipant =
      conversation &&
      Array.isArray(conversation.participants) &&
      conversation.participants.some((pid) => String(pid?._id || pid) === String(reporterId));
    if (!isParticipant) {
      throw new AppError('You are not authorized to report this message.', 403, 'FORBIDDEN');
    }
    return { targetUserId: message.senderId };
  }

  throw new AppError('Unsupported report target type.', 400, 'INVALID_REPORT_TARGET');
}

export function toUserReportDTO(doc) {
  if (!doc) return null;
  const r = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(r._id || r.id),
    targetType: r.targetType,
    targetId: String(r.targetId),
    category: r.category,
    reason: r.reason,
    details: r.details || '',
    status: r.status || 'pending',
    actionTaken: r.actionTaken || '',
    resolvedAt: r.resolvedAt || null,
    createdAt: r.createdAt,
  };
}

export const reportService = {
  async createReport(payload, reporterId) {
    const { targetUserId } = await resolveTargetForUserReport(
      payload.targetType,
      payload.targetId,
      reporterId
    );

    const existing = await Report.findOne({
      reporterId,
      targetType: payload.targetType,
      targetId: payload.targetId,
    });
    if (existing) {
      throw new AppError('You have already reported this item.', 409, 'ALREADY_REPORTED');
    }

    try {
      const created = await Report.create({
        reporterId,
        targetType: payload.targetType,
        targetId: payload.targetId,
        targetUserId,
        category: payload.category,
        reason: payload.reason,
        details: payload.details || '',
      });
      return toUserReportDTO(created);
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppError('You have already reported this item.', 409, 'ALREADY_REPORTED');
      }
      throw err;
    }
  },

  async listMyReports(reporterId) {
    const docs = await Report.find({ reporterId }).sort({ createdAt: -1 }).limit(50);
    return docs.map(toUserReportDTO);
  },
};
