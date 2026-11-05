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
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="h-[88dvh] gap-0 rounded-t-card p-0 lg:hidden"
        // Fokus auf das Blatt selbst: sonst landet er auf „Neues Gespräch“ und dessen Tooltip springt auf.
        // Das Eingabefeld bekommt ihn nicht, weil sonst auf dem Handy sofort die Tastatur das Gespräch verdeckt.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        <SheetTitle className="sr-only">KI-Dock</SheetTitle>
        <SheetDescription className="sr-only">Fragen an Cortex über Notizen, Aufgaben und Termine.</SheetDescription>
        <DockContent onClose={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
