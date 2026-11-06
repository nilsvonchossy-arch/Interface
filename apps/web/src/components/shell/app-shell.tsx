'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { timing } from '@/design/motion';
import { isMod, isTyping } from '@/lib/platform';
import type { UiPrefs } from '@/lib/prefs';
import { UiStoreProvider, useUi } from '@/lib/ui-store';
import { LazyStage } from '../visuals/lazy-stage';
import { cn } from '@/lib/utils';
import { VaultEventsProvider } from '@/lib/vault-events';
import { hydrateVoiceSettings, useVoice } from '@/lib/voice/store';
import { KiDock } from './ki-dock';
import { MobileNav } from './mobile-nav';
import { SCREENS } from './nav';
import { Sidebar } from './sidebar';
import { useOpenDock } from './use-open-dock';
import { useLeaving, useLinkCapture, useNavigate } from './use-navigation';

// Erst laden, wenn sie zum ersten Mal geöffnet werden: spart JavaScript beim Start.
const CommandPalette = dynamic(() => import('./command-palette').then((m) => m.CommandPalette), { ssr: false });
const MobileKiDock = dynamic(() => import('./ki-dock-mobile').then((m) => m.MobileKiDock), { ssr: false });
const VoiceDebug = dynamic(() => import('../voice/voice-debug').then((m) => m.VoiceDebug), { ssr: false });

function LazyOverlays() {
  const paletteOpen = useUi((s) => s.paletteOpen);
  const mobileDockOpen = useUi((s) => s.mobileDockOpen);
  const [needed, setNeeded] = useState({ palette: false, dock: false });
  const voiceDebug = useVoice((s) => s.debug);
  useEffect(() => hydrateVoiceSettings(), []);
  if ((paletteOpen && !needed.palette) || (mobileDockOpen && !needed.dock)) {
    setNeeded({ palette: needed.palette || paletteOpen, dock: needed.dock || mobileDockOpen });
  }
  return (
    <>
      {needed.palette && <CommandPalette />}
      {needed.dock && <MobileKiDock />}
      {voiceDebug && <VoiceDebug />}
    </>
  );
}

interface Props {
  prefs: UiPrefs;
  vaultName: string;
  children: React.ReactNode;
}

/** Rahmen aller Screens: Pill-Sidebar links, Inhalt in der Mitte, KI-Dock rechts, Befehlspalette überall. */
export function AppShell({ prefs, vaultName, children }: Props) {
  return (
    <UiStoreProvider initial={prefs}>
      <VaultEventsProvider>
        <Shortcuts />
        <ShellFrame vaultName={vaultName}>{children}</ShellFrame>
        <MobileNav />
        <LazyOverlays />
      </VaultEventsProvider>
    </UiStoreProvider>
  );
}

function ShellFrame({ vaultName, children }: { vaultName: string; children: React.ReactNode }) {
  const captureLinks = useLinkCapture();
  return (
    <div className="flex h-dvh overflow-hidden" onClickCapture={captureLinks}>
      <a
        href="#inhalt"
        className="sr-only z-50 rounded-full bg-primary px-4 py-2 text-primary-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Zum Inhalt springen
      </a>
      <Sidebar vaultName={vaultName} />
      <main id="inhalt" className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <PageTransition>{children}</PageTransition>
        <LazyStage variant="main" />
      </main>
      <KiDock />
    </div>
  );
}

// Seitenwechsel nach Vorlage 4.2: Der alte Inhalt ist nach 80 ms weg (nur Deckkraft), die neue Seite baut
// sich über CSS-Klassen gestaffelt auf. Beim ersten Laden gilt der langsamere Intro-Takt (4.3).
// Auf dem Server bleibt „hydrated“ false, damit Server-HTML und erstes Rendern im Browser übereinstimmen.
let hydrated = false;

/** true auf der Seite, die beim ersten Laden vom Server kam (Intro). Ihre Daten sind frisch. */
const IntroContext = createContext(false);
export function useIsFirstLoad(): boolean {
  return useContext(IntroContext);
}

function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const leaving = useLeaving();
  const clearNav = useUi((s) => s.clearNav);
  // Neue Seite ist da: laufenden Wechsel abschließen.
  useEffect(() => clearNav(), [pathname, clearNav]);
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', leaving && 'page-leaving')}>
      <AnimatedPage key={pathname}>{children}</AnimatedPage>
    </div>
  );
}

function AnimatedPage({ children }: { children: React.ReactNode }) {
  const [intro] = useState(() => !hydrated);
  useEffect(() => {
    hydrated = true;
  }, []);
  const vars = {
    '--base': `${intro ? timing.base.intro : timing.base.nav}ms`,
    '--title-delay': `${intro ? timing.titleDelay.intro : timing.titleDelay.nav}ms`,
  } as React.CSSProperties;
  return (
    <div className="flex min-h-0 flex-1 flex-col" style={vars} data-intro={intro || undefined}>
      <IntroContext.Provider value={intro}>{children}</IntroContext.Provider>
    </div>
  );
}

/** Tastenkürzel: ⌘/Strg+K Palette, ⌘/Strg+J KI-Dock, G dann Buchstabe für Screens (D für den Styleguide). */
function Shortcuts() {
  const navigate = useNavigate();
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const paletteOpen = useUi((s) => s.paletteOpen);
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
      if (Date.now() - pendingG.current < 1200) {
        pendingG.current = 0;
        const screen = SCREENS.find((s) => s.key === key);
        if (screen) navigate(screen.href);
        else if (key === 'd') navigate('/design');
        return;
      }
      if (key === 'g') pendingG.current = Date.now();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, setPaletteOpen, paletteOpen, openDock]);

  return null;
}
