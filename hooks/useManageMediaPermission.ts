import { useCallback, useEffect, useState } from 'react';

import { AppState, Linking, Platform } from 'react-native';

import MediaManagement from '../modules/media-management';

// MANAGE_MEDIA exists on Android 12+ (API 31+) and lets the app delete media
// without a per-item system confirmation dialog. Android 11 always asks.
const SUPPORTS_MANAGE_MEDIA =
  Platform.OS === 'android' &&
  (Platform.Version as number) >= 31 &&
  MediaManagement !== null;

function checkManageMedia() {
  return !SUPPORTS_MANAGE_MEDIA || !!MediaManagement?.canManageMedia();
}

export function useManageMediaPermission() {
  const [hasManageMedia, setHasManageMedia] = useState(checkManageMedia);
  const [skipped, setSkipped] = useState(false);

  // Re-check on return from settings, where the user may or may not have
  // enabled the permission.
  useEffect(() => {
    if (!SUPPORTS_MANAGE_MEDIA) return;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') setHasManageMedia(checkManageMedia());
    });
    return () => sub.remove();
  }, []);

  const requestManageMedia = useCallback(async () => {
    try {
      MediaManagement?.openManageMediaSettings();
    } catch {
      await Linking.openSettings();
    }
  }, []);

  const skipManageMedia = useCallback(() => setSkipped(true), []);

  return {
    manageMediaResolved: hasManageMedia || skipped,
    requestManageMedia,
    skipManageMedia,
  };
}
