'use client';

import { motion, MotionConfig } from 'motion/react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { pageEnter } from '@/design/motion';
import { isMod, isTyping } from '@/lib/platform';
import type { UiPrefs } from '@/lib/prefs';
import { UiStoreProvider, useUi } from '@/lib/ui-store';
import { VaultEventsProvider } from '@/lib/vault-events';
import { KiDock } from './ki-dock';
import { MobileNav } from './mobile-nav';
import { SCREENS } from './nav';
import { Sidebar } from './sidebar';
import { useOpenDock } from './use-open-dock';

// Erst laden, wenn sie zum ersten Mal geöffnet werden: spart JavaScript beim Start.
const CommandPalette = dynamic(() => import('./command-palette').then((m) => m.CommandPalette), { ssr: false });
const MobileKiDock = dynamic(() => import('./ki-dock-mobile').then((m) => m.MobileKiDock), { ssr: false });

function LazyOverlays() {
  const paletteOpen = useUi((s) => s.paletteOpen);
  const mobileDockOpen = useUi((s) => s.mobileDockOpen);
  const [needed, setNeeded] = useState({ palette: false, dock: false });
  if ((paletteOpen && !needed.palette) || (mobileDockOpen && !needed.dock)) {
    setNeeded({ palette: needed.palette || paletteOpen, dock: needed.dock || mobileDockOpen });
  }
  return (
    <>
      {needed.palette && <CommandPalette />}
      {needed.dock && <MobileKiDock />}
    </>
  );
}

interface Props {
  prefs: UiPrefs;
  vaultName: string;
  isDemo: boolean;
  children: React.ReactNode;
}

/** Rahmen aller Screens: Sidebar links, Inhalt in der Mitte, KI-Dock rechts, Befehlspalette überall. */
export function AppShell({ prefs, vaultName, isDemo, children }: Props) {
  return (
    <UiStoreProvider initial={prefs}>
      <VaultEventsProvider>
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={300}>
            <Shortcuts />
            <div className="flex h-dvh overflow-hidden">
              <a
                href="#inhalt"
                className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
              >
                Zum Inhalt springen
              </a>
              <Sidebar vaultName={vaultName} isDemo={isDemo} />
              <main
                id="inhalt"
                className="relative flex min-w-0 flex-1 flex-col overflow-hidden pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0"
              >
                <PageTransition>{children}</PageTransition>
              </main>
              <KiDock />
            </div>
            <MobileNav />
            <LazyOverlays />
          </TooltipProvider>
        </MotionConfig>
      </VaultEventsProvider>
    </UiStoreProvider>
  );
}

// Beim ersten Laden ist der Inhalt sofort sichtbar (schnelles erstes Bild, auch ohne JavaScript).
// Erst Wechsel zwischen Screens blenden sanft ein. Auf dem Server bleibt „hydrated“ immer false.
let hydrated = false;

function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return <AnimatedPage key={pathname}>{children}</AnimatedPage>;
}

function AnimatedPage({ children }: { children: React.ReactNode }) {
  const [animate] = useState(() => hydrated);
  useEffect(() => {
    hydrated = true;
  }, []);
  return (
    <motion.div initial={animate ? 'hidden' : false} animate="show" variants={pageEnter} className="flex min-h-0 flex-1 flex-col">
      {children}
    </motion.div>
  );
}

/** Tastenkürzel: ⌘/Strg+K Palette, ⌘/Strg+J KI-Dock, [ Sidebar, G dann Buchstabe für Screens. */
function Shortcuts() {
  const router = useRouter();
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const paletteOpen = useUi((s) => s.paletteOpen);
  const toggleSidebar = useUi((s) => s.toggleSidebar);
  const openDock = useOpenDock();
  const pendingG = useRef<number>(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (isMod(e) && key === 'k') {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
        return;
      }
      if (isMod(e) && key === 'j') {
        e.preventDefault();
        openDock();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || paletteOpen) return;
      if (key === '[') {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      if (Date.now() - pendingG.current < 1200) {
        pendingG.current = 0;
        const screen = SCREENS.find((s) => s.key === key);
        if (screen) router.push(screen.href);
        else if (key === 'd') router.push('/design');
        return;
      }
      if (key === 'g') pendingG.current = Date.now();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router, setPaletteOpen, paletteOpen, toggleSidebar, openDock]);

  return null;
}
