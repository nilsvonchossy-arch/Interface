'use client';

// Rahmen für den Lagebild-Player (Phase 6, Feinschliff): Die Folge läuft als Teil von Cortex statt als eingebettete
// Fremdseite. Der Player (Globus, Stimmen, Untertitel, Erklär-Grafiken) kommt aus src/lagebild-app/ und wird erst
// hier im Browser geladen. Großansicht legt ihn über die ganze App.

import { FORMAT_LABEL, plainHeadline } from '@cortex/lagebild/labels';
import { useEffect, useRef, useState } from 'react';
import type { LagebildApp } from '@/lagebild-app/mount';
import { cn } from '@/lib/utils';

export interface LagebildStageProps {
  /** Folge im Lagebild-Schema 2 oder 3 */
  briefing: unknown;
  /** Ordner für Audiodatei und Archivbilder der Folge (leer: Systemstimme, keine Bilder) */
  base: string;
  /** z. B. „Folge 7“ oder „Demo-Folge“ */
  label: string;
  /** Meldung, die gerade läuft */
  onScene?: (storyId: string | null) => void;
  /** Karte im Player angetippt */
  onOpenStory?: (storyId: string) => void;
}

export default function LagebildStage({ briefing, base, label, onScene, onOpenStory }: LagebildStageProps) {
  const host = useRef<HTMLDivElement>(null);
  const app = useRef<LagebildApp | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const [playable, setPlayable] = useState(true);
  // Neueste Rückrufe, ohne den Player neu aufzubauen
  const cb = useRef({ onScene, onOpenStory, briefing, base, label });
  useEffect(() => {
    cb.current = { onScene, onOpenStory, briefing, base, label };
  });

  // Globus erst starten, wenn die Seite steht: bei der ersten Bewegung, Taste oder Berührung, spätestens nach 4 s.
  // Bis dahin zeigt die Übersicht (Server-HTML) dasselbe Startbild. Der Globus zeichnet laufend; so bremst er das
  // Laden der Seite nicht.
  useEffect(() => {
    let cancelled = false;
    let mounted: LagebildApp | null = null;
    let started = false;
    const triggers = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'] as const;

    const boot = async () => {
      const { mountLagebild } = await import('@/lagebild-app/mount');
      if (cancelled || !host.current) return;
      let wasPlaying = false;
      mounted = mountLagebild(host.current, {
        scene: (id) => cb.current.onScene?.(id),
        // Auf dem Handy wie ein Video-Player: Abspielen öffnet die Großansicht (sonst fehlt der Platz)
        state: (playing) => {
          if (playing && !wasPlaying && window.matchMedia('(max-width: 767px)').matches) setExpanded(true);
          wasPlaying = playing;
        },
        openStory: (id) => {
          setExpanded(false);
          cb.current.onOpenStory?.(id);
        },
        expand: setExpanded,
      });
      app.current = mounted;
      setPlayable(mounted.show(cb.current.briefing, cb.current.base, cb.current.label));
      setReady(true);
    };

    const start = () => {
      if (started) return;
      started = true;
      stopWaiting();
      void boot();
    };
    const timer = setTimeout(start, 4000);
    const stopWaiting = () => {
      for (const t of triggers) window.removeEventListener(t, start, true);
      clearTimeout(timer);
    };
    for (const t of triggers) window.addEventListener(t, start, { capture: true, passive: true });

    return () => {
      cancelled = true;
      stopWaiting();
      mounted?.destroy();
      app.current = null;
    };
  }, []);

  // Andere Folge (Tag gewechselt)
  useEffect(() => {
    if (app.current) setPlayable(app.current.show(briefing, base, label));
  }, [briefing, base, label]);

  useEffect(() => {
    app.current?.setExpanded(expanded);
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [expanded]);

  return (
    <>
      {expanded && <div className="stage-in fixed inset-0 z-[59] bg-ink md:bg-ink/60 md:backdrop-blur-sm" aria-hidden />}
      <section
        aria-label={`Lagebild-Player, ${label}`}
        data-testid="lagebild-stage"
        data-ready={ready}
        className={cn(
          '@container overflow-hidden rounded-card bg-ink text-ink-fg shadow-card',
          expanded
            ? 'fixed inset-2 z-[60] lg:inset-6'
            : 'relative h-[max(460px,min(calc(100dvh-15rem),740px))] lg:h-[min(80dvh,740px)] lg:min-h-[520px]',
        )}
        style={{ '--lb-bg': 'var(--ink)', '--lb-accent': 'var(--lavender)' } as React.CSSProperties}
      >
        <div ref={host} className="h-full w-full" data-testid="lagebild-app" />
        {!ready && <StagePlaceholder briefing={briefing} label={label} />}
        {ready && !playable && (
          <p className="absolute inset-x-6 bottom-6 rounded-2xl bg-white/10 px-4 py-3 text-sm text-ink-fg/80">
            Diese Folge lässt sich hier nicht abspielen (unbekanntes Format). Die Meldungen stehen unten.
          </p>
        )}
      </section>
    </>
  );
}

interface PosterStory {
  topic: string;
  format: string;
  headline: string;
  category: string;
}

/** Datum wie im Player: „Donnerstag, 5. November“ */
const longDate = (iso: string) =>
  new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${iso}T12:00:00Z`),
  );

/**
 * Bis der Player geladen ist: dieselbe Übersicht wie sein Startbild, schon im Server-HTML. So steht der größte Text
 * sofort da (Lighthouse LCP) und nichts springt, wenn der Player übernimmt.
 */
export function StagePlaceholder({ briefing, label }: { briefing?: unknown; label: string }) {
  const b = (briefing ?? {}) as { date?: string; stories?: PosterStory[]; categories?: { id: string; color: string }[] };
  const stories = b.stories ?? [];
  const color = (id: string) => b.categories?.find((c) => c.id === id)?.color ?? 'var(--lavender)';
  return (
    <div
      className="pointer-events-none absolute inset-0 flex flex-col justify-end px-4 pt-5 pb-4 @[900px]:justify-center"
      aria-hidden
    >
      {/* Globus angedeutet, wo der echte erscheint */}
      <div className="absolute top-[29%] left-1/2 size-[min(80cqw,44cqh)] -translate-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,rgb(255_255_255/0.12),rgb(255_255_255/0.03)_60%,transparent_70%)] @[900px]:top-1/2 @[900px]:left-[calc((100cqw-480px)/2)] @[900px]:size-[min(36cqw,72cqh)]" />
      <div className="relative mx-auto flex w-full max-w-[600px] flex-col gap-3.5 rounded-[28px] border border-white/8 bg-white/[0.06] p-[22px] backdrop-blur-xl @[900px]:mr-0 @[900px]:max-w-[480px]">
        <p className="text-[13px] leading-none font-semibold text-lavender">Lagebild · {label}</p>
        {b.date && (
          <p className="-mt-1 text-[clamp(26px,5.4vw,34px)] leading-[1.12] font-bold tracking-[-0.025em]">{longDate(b.date)}</p>
        )}
        <p className="-mt-1.5 text-sm text-ink-fg/60">
          {stories.length} {stories.length === 1 ? 'Meldung' : 'Meldungen'}
        </p>
        <ol className="flex flex-col">
          {stories.map((s, i) => (
            <li
              key={i}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-0.5 border-b border-white/8 py-2.5 last:border-b-0"
            >
              <span
                className="row-span-2 size-10 rounded-xl"
                style={{ background: `color-mix(in srgb, ${color(s.category)} 18%, transparent)` }}
              />
              <span className="text-xs font-semibold" style={{ color: color(s.category) }}>
                {s.topic} · {FORMAT_LABEL[s.format] ?? s.format}
              </span>
              <span className="text-[15.5px] leading-snug font-semibold">{plainHeadline(s.headline)}</span>
            </li>
          ))}
        </ol>
        <div className="flex h-[50px] items-center justify-center rounded-full bg-lavender text-[15px] font-semibold text-ink">
          Folge abspielen
        </div>
      </div>
    </div>
  );
}
