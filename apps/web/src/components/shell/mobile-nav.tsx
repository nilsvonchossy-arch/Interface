'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Menu, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';
import { screenForPath, SCREENS } from './nav';

const MoreSheet = dynamic(() => import('./more-sheet').then((m) => m.MoreSheet), { ssr: false });

/** Untere Leiste auf dem Handy: drei Screens, KI in der Mitte, „Mehr“ für den Rest. */
export function MobileNav() {
  const pathname = usePathname();
  const active = screenForPath(pathname);
  const setMobileDockOpen = useUi((s) => s.setMobileDockOpen);
  const [more, setMore] = useState(false);
  const byId = (id: string) => SCREENS.find((s) => s.id === id)!;
  const heute = byId('heute');
  const todos = byId('todos');
  const brain = byId('brain');

  const item = (screen: (typeof SCREENS)[number]) => {
    const Icon = screen.icon;
    const isActive = active?.id === screen.id;
    return (
      <Link
        key={screen.id}
        href={screen.href}
        aria-current={isActive ? 'page' : undefined}
        className={cn('flex flex-1 flex-col items-center gap-0.5 py-1.5 text-2xs', isActive ? 'text-fg' : 'text-fg-3')}
      >
        <Icon className={cn('size-5', isActive && 'text-accent-fg')} />
        {screen.label}
      </Link>
    );
  };

  return (
    <>
      <nav
        aria-label="Navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center border-t bg-bg-sidebar/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {item(heute)}
        {item(todos)}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={() => setMobileDockOpen(true)}
            aria-label="KI fragen"
            className="-mt-5 flex size-12 items-center justify-center rounded-full bg-primary text-primary-fg shadow-lg ring-4 shadow-black/30 ring-bg"
          >
            <Sparkles className="size-5" />
          </button>
        </div>
        {item(brain)}
        <button
          type="button"
          onClick={() => setMore(true)}
          className="flex flex-1 flex-col items-center gap-0.5 py-1.5 text-2xs text-fg-3"
          aria-label="Weitere Screens"
        >
          <Menu className="size-5" />
          Mehr
        </button>
      </nav>

      {more && <MoreSheet open={more} onOpenChange={setMore} />}
    </>
  );
}
