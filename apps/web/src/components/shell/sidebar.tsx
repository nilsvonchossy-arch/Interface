'use client';

import Link from 'next/link';
import { useTheme } from 'next-themes';
import { Moon, Search, Sparkles, Sun, SwatchBook } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useIndicator } from '@/lib/use-indicator';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';
import { useVaultConnection } from '@/lib/vault-events';
import { screenForPath, SCREENS } from './nav';
import { useOpenDock } from './use-open-dock';
import { useActivePath } from './use-navigation';

// Intro-Klassen nur beim ersten Laden der App (Vorlage 4.3), nicht bei späteren Wechseln.
let introDone = false;

/**
 * Sidebar nach der Design-Vorlage (Abschnitt 3): schwebende dunkle Pill, 72 px breit, 24 px Abstand.
 * Ein Lavendel-Kreis und eine Notch für die ganze Pill gleiten gemeinsam zum aktiven Eintrag
 * (translate, 420 ms Expo-Kurve, kein Überschwingen; CSS-Ersatz aus der Vorlage). Tooltip sofort beim Hover.
 */
export function Sidebar({ vaultName }: { vaultName: string }) {
  const activePath = useActivePath();
  const active = activePath === '/design' ? 'design' : screenForPath(activePath)?.id;
  const intro = !introDone;
  useEffect(() => {
    introDone = true;
  }, []);
  const pill = useRef<HTMLDivElement>(null);
  const box = useIndicator(pill, '[data-active="true"]', active);
  const centerY = box.y + box.height / 2;

  return (
    <aside aria-label="Hauptnavigation" className="relative z-30 hidden shrink-0 py-6 pl-6 md:block">
      <div ref={pill} className="relative flex h-full w-[72px] flex-col items-center py-5">
        {/* Die Pill selbst: eigene Ebene, damit das Intro (scaleY) die Icons nicht verzerrt */}
        <div
          aria-hidden
          className={cn('absolute inset-0 rounded-full bg-ink dark:ring-1 dark:ring-line-strong', intro && 'intro-sidebar')}
        />
        {/* Indikator und Notch: je ein Element, das per translate gleitet */}
        <span
          aria-hidden
          data-indicator
          className={cn(
            'absolute top-0 left-3 size-12 rounded-full bg-lavender-soft',
            box.animate && 'indicator-move',
            intro && 'intro-pop',
          )}
          style={{ translate: `0 ${centerY - 24}px`, opacity: box.ready ? 1 : 0 }}
        />
        <span
          aria-hidden
          data-notch
          className={cn(
            'absolute top-0 left-[calc(100%+6px)] h-6 w-[11px] rounded-r-full bg-notch',
            box.animate && 'indicator-move',
            intro && 'intro-pop',
          )}
          style={{ translate: `0 ${centerY - 12}px`, opacity: box.ready ? 1 : 0 }}
        />

        <Logo vaultName={vaultName} intro={intro} n={0} />

        <nav className="relative mt-6 flex min-h-0 w-full flex-1 flex-col items-center justify-evenly">
          {SCREENS.map((screen, i) => {
            const Icon = screen.icon;
            return (
              <NavItem key={screen.id} label={screen.label} active={active === screen.id} intro={intro} n={i + 1}>
                <Link
                  href={screen.href}
                  prefetch
                  aria-label={screen.label}
                  aria-current={active === screen.id ? 'page' : undefined}
                >
                  <Icon />
                </Link>
              </NavItem>
            );
          })}
        </nav>

        <div className="relative mt-4 flex w-full flex-col items-center gap-1">
          <Tools intro={intro} start={SCREENS.length + 1} active={active} />
        </div>
      </div>
    </aside>
  );
}

function Tools({ intro, start, active }: { intro: boolean; start: number; active?: string }) {
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const openDock = useOpenDock();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <>
      <NavItem label="Suchen und Befehle · Strg/⌘ K" intro={intro} n={start}>
        <button type="button" onClick={() => setPaletteOpen(true)} aria-label="Suchen und Befehle">
          <Search />
        </button>
      </NavItem>
      <NavItem label="KI fragen · Strg/⌘ J" intro={intro} n={start + 1}>
        <button type="button" onClick={openDock} aria-label="KI fragen">
          <Sparkles />
        </button>
      </NavItem>
      <NavItem label="Hell oder dunkel" intro={intro} n={start + 2}>
        <button
          type="button"
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          aria-label="Hell oder dunkel umschalten"
        >
          <Moon className="dark:hidden" />
          <Sun className="hidden dark:block" />
        </button>
      </NavItem>
      <NavItem label="Styleguide" active={active === 'design'} intro={intro} n={start + 3}>
        <Link href="/design" prefetch aria-label="Styleguide" aria-current={active === 'design' ? 'page' : undefined}>
          <SwatchBook />
        </Link>
      </NavItem>
    </>
  );
}

/**
 * Ein Eintrag: 48-px-Kreis in der 72-px-Pill. Zustände laut Vorlage:
 * inaktiv weiß 55 %, Hover weiß 90 % mit Kreis white/8 (150 ms), aktiv Lavendel-soft-Kreis mit Ink-Icon.
 */
function NavItem({
  label,
  active = false,
  intro,
  n,
  children,
}: {
  label: string;
  active?: boolean;
  intro: boolean;
  n: number;
  children: React.ReactElement;
}) {
  return (
    <div
      className={cn('group relative flex h-12 w-full shrink-0 items-center justify-center', intro && 'intro-icon')}
      style={{ '--n': n } as React.CSSProperties}
      data-active={active || undefined}
    >
      <span
        aria-hidden
        className={cn(
          'absolute size-10 rounded-full bg-white/8 opacity-0 transition-opacity duration-150',
          !active && 'group-hover:opacity-100',
        )}
      />
      <span
        className={cn(
          'relative z-10 flex *:flex *:size-12 *:items-center *:justify-center *:rounded-full *:outline-offset-[-2px] *:transition-colors *:duration-150 [&_svg]:size-5',
          active ? '*:text-ink' : '*:text-white/55 group-hover:*:text-white/90',
        )}
      >
        {children}
      </span>
      <Tooltip label={label} />
    </div>
  );
}

/** Dunkle Ink-Pill rechts neben der Sidebar. Sofort beim Hover, 140 ms, bleibt während die Seite lädt. */
function Tooltip({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute top-1/2 left-[calc(100%+24px)] z-40 -translate-x-1 -translate-y-1/2 scale-96 rounded-lg bg-ink px-2 py-1 text-xs whitespace-nowrap text-ink-fg opacity-0 transition-[opacity,translate,scale] duration-(--dur-tooltip) ease-out group-focus-within:translate-x-0 group-focus-within:scale-100 group-focus-within:opacity-100 group-hover:translate-x-0 group-hover:scale-100 group-hover:opacity-100 dark:ring-1 dark:ring-line-strong"
    >
      {label}
    </span>
  );
}

/** Logo oben in der Pill, mit Punkt für die Live-Verbindung zum Vault. */
function Logo({ vaultName, intro, n }: { vaultName: string; intro: boolean; n: number }) {
  const { connection } = useVaultConnection();
  const status =
    connection === 'live'
      ? `Live mit ${vaultName}`
      : connection === 'connecting'
        ? 'Verbinde mit dem Vault …'
        : 'Keine Verbindung zum Vault';
  return (
    <div
      className={cn('group relative flex h-10 w-full shrink-0 items-center justify-center', intro && 'intro-icon')}
      style={{ '--n': n } as React.CSSProperties}
    >
      <Link
        href="/"
        prefetch
        aria-label="Cortex – Heute"
        className="relative flex size-10 items-center justify-center rounded-full outline-offset-[-2px]"
      >
        <LogoMark className="size-7" />
        <span
          data-testid="live-status"
          data-state={connection}
          className={cn(
            'absolute right-0.5 bottom-0.5 size-2.5 rounded-full ring-2 ring-ink',
            connection === 'live' && 'bg-success',
            connection === 'connecting' && 'bg-warning',
            connection === 'offline' && 'bg-danger',
          )}
        />
      </Link>
      <Tooltip label={status} />
    </div>
  );
}

/** Wortmarke: zwei Halbkreise wie zwei Hirnhälften, verbunden durch einen Punkt. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('shrink-0', className)} aria-hidden>
      <path d="M11 4.5a7.5 7.5 0 0 0 0 15" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M13 4.5a7.5 7.5 0 0 1 0 15" fill="none" stroke="var(--lavender-soft)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2" fill="#ffffff" />
    </svg>
  );
}
