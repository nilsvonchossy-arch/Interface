'use client';

// UI-Zustand der App-Shell (Zustand). Startwerte kommen vom Server aus Cookies,
// jede Änderung schreibt das Cookie zurück.

import { createContext, useContext, useState } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import { COOKIE, writePrefCookie, type UiPrefs } from './prefs';

/** Laufender Seitenwechsel: Von wo nach wo. Steuert Abgang (80 ms) und den Sidebar-Indikator sofort beim Klick. */
export interface PendingNav {
  from: string;
  to: string;
}

export interface UiState extends UiPrefs {
  paletteOpen: boolean;
  mobileDockOpen: boolean;
  pending: PendingNav | null;
  setDockOpen: (open: boolean) => void;
  toggleDock: () => void;
  setPaletteOpen: (open: boolean) => void;
  setMobileDockOpen: (open: boolean) => void;
  startNav: (from: string, to: string) => void;
  clearNav: () => void;
}

function createUiStore(initial: UiPrefs): StoreApi<UiState> {
  let navTimer: ReturnType<typeof setTimeout> | undefined;
  return createStore<UiState>()((set, get) => ({
    ...initial,
    paletteOpen: false,
    mobileDockOpen: false,
    pending: null,
    setDockOpen: (dockOpen) => {
      writePrefCookie(COOKIE.dock, dockOpen ? '1' : '0');
      set({ dockOpen });
    },
    toggleDock: () => get().setDockOpen(!get().dockOpen),
    setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
    setMobileDockOpen: (mobileDockOpen) => set({ mobileDockOpen }),
    startNav: (from, to) => {
      if (from === to) return;
      clearTimeout(navTimer);
      // Sicherheitsnetz: Kommt die neue Seite nicht (Fehler, Abbruch), nichts hängen lassen.
      navTimer = setTimeout(() => set({ pending: null }), 5000);
      set({ pending: { from, to } });
    },
    clearNav: () => {
      clearTimeout(navTimer);
      if (get().pending) set({ pending: null });
    },
  }));
}

const UiContext = createContext<StoreApi<UiState> | null>(null);

export function UiStoreProvider({ initial, children }: { initial: UiPrefs; children: React.ReactNode }) {
  const [store] = useState(() => createUiStore(initial));
  return <UiContext.Provider value={store}>{children}</UiContext.Provider>;
}

export function useUi<T>(selector: (state: UiState) => T): T {
  const store = useContext(UiContext);
  if (!store) throw new Error('useUi braucht den UiStoreProvider');
  return useStore(store, selector);
}
