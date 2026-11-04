'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Moon, Palette, Search, Sun } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';
import { screenForPath, SCREENS } from './nav';

/** „Mehr“ auf dem Handy: alle Screens, Suche, Hell/Dunkel, Styleguide. Wird erst beim Öffnen geladen. */
export function MoreSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const active = screenForPath(usePathname());
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="gap-0 rounded-t-card p-0 md:hidden">
        <SheetTitle className="px-5 pt-5 text-sm">Alle Screens</SheetTitle>
        <SheetDescription className="sr-only">Navigation zu allen Bereichen von Cortex</SheetDescription>
        <div className="grid grid-cols-3 gap-2 p-4">
          {SCREENS.map((s) => {
            const Icon = s.icon;
            return (
              <Link
                key={s.id}
                href={s.href}
                onClick={() => onOpenChange(false)}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-tile bg-surface-2 px-2 py-3 text-xs',
                  active?.id === s.id ? 'bg-lavender-soft text-ink' : 'text-fg-2',
                )}
              >
                <Icon className="size-5 text-fg-3" />
                {s.label}
              </Link>
            );
          })}
        </div>
        <div className="flex gap-2 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              setPaletteOpen(true);
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-surface-2 px-3 py-2 text-xs text-fg-2"
          >
            <Search className="size-4" /> Suchen
          </button>
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-surface-2 px-3 py-2 text-xs text-fg-2"
          >
            <Moon className="size-4 dark:hidden" />
            <Sun className="hidden size-4 dark:block" /> Hell/Dunkel
          </button>
          <Link
            href="/design"
            onClick={() => onOpenChange(false)}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-surface-2 px-3 py-2 text-xs text-fg-2"
          >
            <Palette className="size-4" /> Styleguide
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
