import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { reportService } from '../services/reportService';
import { useRealtime } from './RealtimeContext';

const PlatformContext = createContext(null);

export function PlatformProvider({ children }) {
  const { user } = useAuth();
  const { subscribeToPlatform } = useRealtime();
  const [settings, setSettings] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [dismissedIds, setDismissedIds] = useState([]);

  const refreshPlatformStatus = useCallback(async () => {
    try {
      const data = await reportService.getPlatformStatus();
      setSettings(data.settings);
      setAnnouncements(data.announcements);
    } catch {
      // Non-fatal fallback: keep UI usable if platform status temporarily fails
    }
  }, []);

  useEffect(() => {
    refreshPlatformStatus();
  }, [refreshPlatformStatus, user?.id, user?.role]);

  useEffect(() => {
    return subscribeToPlatform(() => {
      refreshPlatformStatus();
    });
  }, [subscribeToPlatform, refreshPlatformStatus]);

  const dismissAnnouncement = useCallback((id) => {
    setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  return (
    <PlatformContext.Provider
      value={{
        settings,
        announcements,
        dismissedIds,
        dismissAnnouncement,
        refreshPlatformStatus,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  return (
    ctx || {
      settings: null,
      announcements: [],
      dismissedIds: [],
      dismissAnnouncement: () => {},
      refreshPlatformStatus: async () => {},
    }
  );
}
