'use client';

import { useCallback } from 'react';
import { useUi } from '@/lib/ui-store';

/** Ab 1024 px ist der KI-Dock eine feste Spalte, darunter ein Overlay (iPad hochkant, Handy). */
export function useOpenDock(): () => void {
  const toggleDock = useUi((s) => s.toggleDock);
  const setMobileDockOpen = useUi((s) => s.setMobileDockOpen);
  return useCallback(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) toggleDock();
    else setMobileDockOpen(true);
  }, [toggleDock, setMobileDockOpen]);
}
