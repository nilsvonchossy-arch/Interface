'use client';

// UI-Zustand der App-Shell (Zustand). Startwerte kommen vom Server aus Cookies,
// jede Änderung schreibt das Cookie zurück.

import { createContext, useContext, useState } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import { COOKIE, writePrefCookie, type Accent, type UiPrefs } from './prefs';

export interface UiState extends UiPrefs {
  paletteOpen: boolean;
  mobileDockOpen: boolean;
  setAccent: (accent: Accent) => void;
  setDockOpen: (open: boolean) => void;
  toggleDock: () => void;
  toggleSidebar: () => void;
  setPaletteOpen: (open: boolean) => void;
  setMobileDockOpen: (open: boolean) => void;
}

function createUiStore(initial: UiPrefs): StoreApi<UiState> {
  return createStore<UiState>()((set, get) => ({
    ...initial,
    paletteOpen: false,
    mobileDockOpen: false,
    setAccent: (accent) => {
      writePrefCookie(COOKIE.accent, accent);
      document.documentElement.dataset.accent = accent;
      set({ accent });
    },
    setDockOpen: (dockOpen) => {
      writePrefCookie(COOKIE.dock, dockOpen ? '1' : '0');
      set({ dockOpen });
    },
    toggleDock: () => get().setDockOpen(!get().dockOpen),
    toggleSidebar: () => {
      const sidebarCollapsed = !get().sidebarCollapsed;
      writePrefCookie(COOKIE.sidebar, sidebarCollapsed ? '1' : '0');
      set({ sidebarCollapsed });
    },
    setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
    setMobileDockOpen: (mobileDockOpen) => set({ mobileDockOpen }),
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
