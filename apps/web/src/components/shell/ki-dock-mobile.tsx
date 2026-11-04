'use client';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useUi } from '@/lib/ui-store';
import { DockContent } from './ki-dock';

/** Unter 1024 px: KI-Dock als Blatt von unten. Wird erst beim ersten Öffnen geladen. */
export function MobileKiDock() {
  const open = useUi((s) => s.mobileDockOpen);
  const setOpen = useUi((s) => s.setMobileDockOpen);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="bottom" showCloseButton={false} className="h-[88dvh] gap-0 rounded-t-2xl border-t p-0 lg:hidden">
        <SheetTitle className="sr-only">KI-Dock</SheetTitle>
        <SheetDescription className="sr-only">Fragen an Cortex, ab Phase 4 mit echter KI.</SheetDescription>
        <DockContent onClose={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
