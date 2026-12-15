import mongoose from 'mongoose';
import { Announcement } from '../models/Announcement.js';
import { PlatformSettings } from '../models/PlatformSettings.js';

export const DEFAULT_PLATFORM_SETTINGS = {
  key: 'global',
  registrationsEnabled: true,
  taskPostingEnabled: true,
  maintenanceMode: false,
  maintenanceMessage:
    'CampusCrew is undergoing scheduled maintenance. Please check back shortly.',
  supportEmail: 'support@campuscrew.dev',
  lastChangeReason: '',
  updatedAt: null,
};

function canRunQuery(fn) {
  return mongoose.connection.readyState === 1 || typeof fn?.mock === 'object';
}

export function serializePlatformSettings(doc, { includeAdminMeta = false } = {}) {
  const s = doc
    ? typeof doc.toObject === 'function'
      ? doc.toObject()
      : doc
    : DEFAULT_PLATFORM_SETTINGS;

  const base = {
    registrationsEnabled:
      s.registrationsEnabled === undefined ? true : Boolean(s.registrationsEnabled),
    taskPostingEnabled:
      s.taskPostingEnabled === undefined ? true : Boolean(s.taskPostingEnabled),
    maintenanceMode: Boolean(s.maintenanceMode),
    maintenanceMessage:
      s.maintenanceMessage || DEFAULT_PLATFORM_SETTINGS.maintenanceMessage,
    supportEmail: s.supportEmail || DEFAULT_PLATFORM_SETTINGS.supportEmail,
  };

  if (!includeAdminMeta) {
    return base;
  }

  return {
    ...base,
    key: 'global',
    lastChangeReason: s.lastChangeReason || '',
    updatedBy: s.updatedBy ? String(s.updatedBy) : null,
    updatedAt: s.updatedAt || null,
  };
}

export function toAnnouncementDTO(doc) {
  if (!doc) return null;
  const a = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const isPopCreator = a.createdBy && typeof a.createdBy === 'object' && a.createdBy.name;

  return {
    id: String(a._id || a.id),
    title: a.title,
    message: a.message,
    severity: a.severity || 'info',
    audience: a.audience || 'all',
    isActive: a.isActive === undefined ? true : Boolean(a.isActive),
    expiresAt: a.expiresAt || null,
    createdBy: isPopCreator ? String(a.createdBy._id) : a.createdBy ? String(a.createdBy) : null,
    createdByName: isPopCreator ? a.createdBy.name : 'CampusCrew Ops',
    deactivatedAt: a.deactivatedAt || null,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

export const platformSettingsService = {
  async getEffectiveSettings({ includeAdminMeta = false } = {}) {
    if (!canRunQuery(PlatformSettings.findOne)) {
      return serializePlatformSettings(null, { includeAdminMeta });
    }
    const doc = await PlatformSettings.findOne({ key: 'global' });
    return serializePlatformSettings(doc, { includeAdminMeta });
  },

  async listActiveAnnouncements(viewerRole = null) {
    if (!canRunQuery(Announcement.find)) {
      return [];
    }

    const now = new Date();
    let allowedAudiences = ['all'];
    if (viewerRole === 'client') {
      allowedAudiences = ['all', 'clients'];
    } else if (viewerRole === 'freelancer') {
      allowedAudiences = ['all', 'freelancers'];
    } else if (viewerRole === 'admin') {
      allowedAudiences = ['all', 'clients', 'freelancers'];
    }

    const docs = await Announcement.find({
      isActive: true,
      audience: { $in: allowedAudiences },
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    })
      .sort({ createdAt: -1 })
      .limit(10);

    return docs.map(toAnnouncementDTO);
  },

  async getPublicPlatformStatus(viewerRole = null) {
    const [settings, announcements] = await Promise.all([
      this.getEffectiveSettings({ includeAdminMeta: false }),
      this.listActiveAnnouncements(viewerRole),
    ]);

    return {
      settings,
      announcements,
    };
  },
};
