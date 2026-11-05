'use client';

// Eine einzige Live-Verbindung (SSE) zum Vault für die ganze App.
// Komponenten melden sich mit useVaultEvent an, statt eigene Verbindungen zu öffnen.

import type { VaultEvent, VaultStats } from '@cortex/vault';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

export type Connection = 'connecting' | 'live' | 'offline';
type Handler = (event: VaultEvent | { kind: 'ready'; stats: VaultStats; reconnect: boolean }) => void;

interface VaultEventsValue {
  connection: Connection;
  stats: VaultStats | null;
  subscribe: (handler: Handler) => () => void;
}

const VaultEventsContext = createContext<VaultEventsValue | null>(null);

export function VaultEventsProvider({ children }: { children: React.ReactNode }) {
  const [connection, setConnection] = useState<Connection>('connecting');
  const [stats, setStats] = useState<VaultStats | null>(null);
  const handlers = useRef(new Set<Handler>());
  const [subscribe] = useState(() => (handler: Handler) => {
    handlers.current.add(handler);
    return () => {
      handlers.current.delete(handler);
    };
  });

  useEffect(() => {
    const source = new EventSource('/api/events');
    let first = true;
    const dispatch: Handler = (event) => handlers.current.forEach((h) => h(event));

    source.addEventListener('ready', (msg) => {
      const s = JSON.parse((msg as MessageEvent<string>).data) as VaultStats;
      setConnection('live');
      setStats(s);
      dispatch({ kind: 'ready', stats: s, reconnect: !first });
      first = false;
    });
    for (const kind of ['upsert', 'remove', 'rescan', 'error'] as const) {
      source.addEventListener(kind, (msg) => {
        // „error“ feuert EventSource auch selbst bei Verbindungsabbruch, dann ohne Daten.
        const data = (msg as MessageEvent<unknown>).data;
        if (typeof data !== 'string') return;
        const event = JSON.parse(data) as VaultEvent;
        if (event.kind === 'rescan') setStats(event.stats);
        dispatch(event);
      });
    }
    source.onerror = () => setConnection(source.readyState === EventSource.CLOSED ? 'offline' : 'connecting');
    return () => source.close();
  }, []);

  return <VaultEventsContext.Provider value={{ connection, stats, subscribe }}>{children}</VaultEventsContext.Provider>;
}

export function useVaultConnection(): { connection: Connection; stats: VaultStats | null } {
  const ctx = useContext(VaultEventsContext);
  if (!ctx) throw new Error('useVaultConnection braucht den VaultEventsProvider');
  return { connection: ctx.connection, stats: ctx.stats };
}

/** Ruft handler bei jedem Vault-Ereignis auf. Der handler darf sich bei jedem Rendern ändern. */
export function useVaultEvent(handler: Handler): void {
  const ctx = useContext(VaultEventsContext);
  if (!ctx) throw new Error('useVaultEvent braucht den VaultEventsProvider');
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  const { subscribe } = ctx;
  useEffect(() => subscribe((e) => latest.current(e)), [subscribe]);
}
