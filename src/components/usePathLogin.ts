'use client';

import { useSyncExternalStore } from 'react';
import { isValidUsername, normalizeUsername } from '@/lib/username';

const noSubscribe = () => () => {};

function loginFromPath(): string {
  const segments = window.location.pathname.split('/').filter(Boolean);
  if (segments.length !== 1) return '';
  let raw = segments[0];
  try {
    raw = decodeURIComponent(raw);
  } catch {
    return '';
  }
  const login = normalizeUsername(raw);
  return isValidUsername(login) ? login : '';
}

/**
 * The username in the address bar (/<login>), read on the client only, so screens that sit in the
 * static shell (the loading press, not-found) can still greet the person by name.
 */
export function usePathLogin(): string {
  return useSyncExternalStore(noSubscribe, loginFromPath, () => '');
}

/** The raw last path segment, for screens that echo what was typed even when it isn't a valid name. */
export function usePathSegment(): string {
  return useSyncExternalStore(
    noSubscribe,
    () => {
      const segments = window.location.pathname.split('/').filter(Boolean);
      try {
        return segments.length === 1 ? decodeURIComponent(segments[0]).slice(0, 60) : '';
      } catch {
        return '';
      }
    },
    () => '',
  );
}
