'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Menu, Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import { useIndicator } from '@/lib/use-indicator';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';
import { screenForPath, SCREENS } from './nav';
import { useActivePath } from './use-navigation';

const MoreSheet = dynamic(() => import('./more-sheet').then((m) => m.MoreSheet), { ssr: false });

/**
 * Handy: dieselbe Ink-Pill wie die Sidebar, quer unten schwebend. Der Lavendel-Kreis gleitet zum
 * aktiven Screen; KI in der Mitte, „Mehr“ für den Rest.
 */
export function MobileNav() {
  const active = screenForPath(useActivePath());
  const setMobileDockOpen = useUi((s) => s.setMobileDockOpen);
  const [more, setMore] = useState(false);
  const byId = (id: string) => SCREENS.find((s) => s.id === id)!;
  const bar = useRef<HTMLElement>(null);
  const box = useIndicator(bar, '[aria-current="page"]', active?.id);

  const item = (screen: (typeof SCREENS)[number]) => {
    const Icon = screen.icon;
    const isActive = active?.id === screen.id;
    return (
      <Link
        key={screen.id}
        href={screen.href}
        prefetch
        aria-label={screen.label}
        aria-current={isActive ? 'page' : undefined}
        className="relative z-10 flex size-12 items-center justify-center rounded-full"
      >
        <Icon className={cn('relative size-5', isActive ? 'text-ink' : 'text-white/60')} />
      </Link>
    );
  };

  return (
    <>
      <nav
        ref={bar}
        aria-label="Navigation"
        className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex h-16 items-center justify-around rounded-full bg-ink px-2 md:hidden dark:ring-1 dark:ring-line-strong"
      >
        {/* Ein Lavendel-Kreis, der per translate zum aktiven Screen gleitet */}
        <span
          aria-hidden
          className={cn('absolute top-2 left-0 size-12 rounded-full bg-lavender-soft', box.animate && 'indicator-move')}
          style={{ translate: `${box.x}px 0`, opacity: box.ready ? 1 : 0 }}
        />
        {item(byId('heute'))}
        {item(byId('todos'))}
        <button
          type="button"
          onClick={() => setMobileDockOpen(true)}
          aria-label="KI fragen"
          className="flex size-12 items-center justify-center rounded-full bg-white text-ink transition-[scale] duration-150 active:scale-95"
        >
          <Sparkles className="size-5" />
        </button>
        {item(byId('brain'))}
        <button
          type="button"
          onClick={() => setMore(true)}
          aria-label="Weitere Screens"
          className="flex size-12 items-center justify-center rounded-full text-white/60"
        >
          <Menu className="size-5" />
        </button>
      </nav>
      {more && <MoreSheet open={more} onOpenChange={setMore} />}
    </>
  );
}
