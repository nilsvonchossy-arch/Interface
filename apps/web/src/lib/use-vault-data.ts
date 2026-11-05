'use client';

// Daten eines Screens aktuell halten: nach einem Seitenwechsel einmal frisch laden (die Seite kann aus dem
// Vorab-Laden der Sidebar stammen) und bei jeder Vault-Änderung leicht verzögert neu laden.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useIsFirstLoad } from '@/components/shell/app-shell';
import { useVaultEvent } from './vault-events';

export function useVaultData<T>(url: string, initial: T): { data: T; reload: () => Promise<void>; setData: (d: T) => void } {
  const [data, setData] = useState<T>(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ctrl = useRef<AbortController | null>(null);

  const reload = useCallback(async () => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    try {
      const res = await fetch(url, { cache: 'no-store', signal: c.signal });
      if (res.ok) setData((await res.json()) as T);
    } catch {
      // abgebrochen oder offline: alte Daten bleiben stehen
    }
  }, [url]);

  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void reload(), 250);
  }, [reload]);

  useVaultEvent((event) => {
    if (event.kind === 'ready' ? event.reconnect : event.kind !== 'error') schedule();
  });

  // Ohne Startdaten (initial === null) immer laden, sonst nur nach einem Seitenwechsel.
  const firstLoad = useIsFirstLoad();
  const [hasInitial] = useState(initial !== null);
  useEffect(() => {
    if (firstLoad && hasInitial) return;
    const t = setTimeout(() => void reload(), 0);
    return () => clearTimeout(t);
  }, [firstLoad, hasInitial, reload]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      ctrl.current?.abort();
    },
    [],
  );

  return { data, reload, setData };
}
