'use client';

import { useSyncExternalStore } from 'react';

const noop = () => () => {};

/** true auf Mac/iPad (⌘), sonst false (Strg). Auf dem Server false, danach echter Wert. */
export function useIsMac(): boolean {
  return useSyncExternalStore(
    noop,
    () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent),
    () => false,
  );
}

/** Prüft auf ⌘ (Mac) bzw. Strg (Windows/Linux). */
export function isMod(e: KeyboardEvent | React.KeyboardEvent): boolean {
  return e.metaKey || e.ctrlKey;
}

export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** false beim Rendern auf dem Server und beim Hydrieren, danach true. Für Werte, die nur der Browser kennt. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
