'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { useUi } from '@/lib/ui-store';

function pathOf(href: string): string {
  return href.split(/[?#]/)[0] || '/';
}

/**
 * Pfad, den Sidebar und Handy-Leiste als aktiv zeigen. Schon beim Klick der neue Pfad,
 * damit der Indikator sofort losgleitet (Vorlage 4.2: 0 ms), nicht erst nach dem Laden.
 */
export function useActivePath(): string {
  const pathname = usePathname();
  const pending = useUi((s) => s.pending);
  return pending && pending.from === pathname ? pending.to : pathname;
}

/** true, solange der alte Inhalt für einen Seitenwechsel ausgeblendet wird. */
export function useLeaving(): boolean {
  const pathname = usePathname();
  const pending = useUi((s) => s.pending);
  return pending !== null && pending.from === pathname && pending.to !== pathname;
}

/** Programmatisch navigieren (Befehlspalette, Tastenkürzel) mit derselben Choreografie wie ein Klick. */
export function useNavigate(): (href: string) => void {
  const router = useRouter();
  const pathname = usePathname();
  const startNav = useUi((s) => s.startNav);
  return useCallback(
    (href: string) => {
      const to = pathOf(href);
      if (to !== pathname) startNav(pathname, to);
      router.push(href);
    },
    [router, pathname, startNav],
  );
}

/** Fängt Klicks auf interne Links ab (vor dem Next-Link selbst), um den Abgang sofort zu starten. */
export function useLinkCapture(): (e: React.MouseEvent) => void {
  const pathname = usePathname();
  const startNav = useUi((s) => s.startNav);
  return useCallback(
    (e: React.MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Nur echte Seitenwechsel; reine Query-Änderungen (z. B. /brain?note=…) bleiben ohne Abgang.
      if (url.pathname !== pathname) startNav(pathname, url.pathname);
    },
    [pathname, startNav],
  );
}
