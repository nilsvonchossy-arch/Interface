'use client';

import { useCallback } from 'react';
import { useUi } from '@/lib/ui-store';

/** Ab 1024 px ist der KI-Dock eine feste Spalte, darunter ein Overlay (iPad hochkant, Handy). Schaltet um. */
export function useOpenDock(): () => void {
  const toggleDock = useUi((s) => s.toggleDock);
  const setMobileDockOpen = useUi((s) => s.setMobileDockOpen);
  return useCallback(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) toggleDock();
    else setMobileDockOpen(true);
  }, [toggleDock, setMobileDockOpen]);
}

/** Öffnet den KI-Dock, ohne ihn zu schließen, wenn er schon offen ist (z. B. „Nachfragen“). */
export function useShowDock(): () => void {
  const setDockOpen = useUi((s) => s.setDockOpen);
  const setMobileDockOpen = useUi((s) => s.setMobileDockOpen);
  return useCallback(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) setDockOpen(true);
    else setMobileDockOpen(true);
  }, [setDockOpen, setMobileDockOpen]);
}
