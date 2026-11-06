'use client';

// Lagebild in Cortex (Phase 6): oben die Folge im Lagebild-Player als Teil von Cortex (Globus, Stimmen, Untertitel,
// Erklär-Grafiken; Code aus dem Lagebild-Repo in src/lagebild-app/), darunter jede Meldung als Karte mit Fakten,
// Quellen, Hintergrund und „Nachfragen“ an die KI. Die laufende Meldung ist markiert, die Karte im Player springt hin.

import type { Briefing, DayEntry, LagebildStory, Origin } from '@cortex/lagebild/schema';
import { FORMAT_LABEL, headlineParts, plainHeadline, storySources } from '@cortex/lagebild/labels';
import { ArrowRight, CalendarClock, ExternalLink, KeyRound, MessageCircleQuestion, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { useShowDock } from '@/components/shell/use-open-dock';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { CountUp } from '@/components/ui/count-up';
import { PillTabs } from '@/components/ui/pill-tabs';
import { TimelineView } from '@/components/visuals/blocks';
import { askAbout } from '@/lib/chat-client';
import { cn } from '@/lib/utils';
// Der Rahmen kommt mit der Seite (Übersicht schon im Server-HTML), Globus und Ablauf lädt er erst im Browser nach
import LagebildStage from '@/components/lagebild/lagebild-stage';

/** Ordner für Audio und Archivbilder je nach Herkunft der Folge */
function assetBase(origin: Origin, pagesUrl: string, repo: string): string {
  if (origin === 'live') return `${pagesUrl}data/`;
  if (origin === 'demo') return `${pagesUrl}demo/`;
  if (origin === 'folge') return `https://raw.githubusercontent.com/${repo}/main/folgen/`;
  return '';
}

interface Data {
  briefing: Briefing;
  origin: Origin;
  days: DayEntry[];
}

const ORIGIN_LABEL: Record<Origin, string> = {
  live: 'Täglicher Lauf',
  folge: 'Von Hand erstellte Folge',
  demo: 'Demo-Folge',
  test: 'Testdaten',
};

const KIND_LABEL: Record<string, string> = {
  kern: 'Kern',
  problem: 'Problem',
  position: 'Position',
  zahl: 'Zahl',
  ausblick: 'Ausblick',
  vorbehalt: 'Vorbehalt',
  hintergrund: 'Hintergrund',
};

const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat('de-AT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${iso}T12:00:00Z`),
  );

export function LagebildView({ initial, pagesUrl, repo }: { initial: Data | null; pagesUrl: string; repo: string }) {
  const [data, setData] = useState<Data | null>(initial);
  const [error, setError] = useState<string | null>(initial ? null : 'Lagebild gerade nicht erreichbar');
  const [loading, setLoading] = useState(false);

  const load = async (date?: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/lagebild${date ? `?date=${date}` : ''}`, { cache: 'no-store' });
      const d = (await res.json()) as Partial<Data> & { error?: string };
      if (!res.ok || !d.briefing) throw new Error(d.error ?? 'Keine Folge');
      setData({ briefing: d.briefing, origin: d.origin!, days: d.days ?? [] });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const b = data?.briefing;
  const live = data?.origin === 'live';
  // Meldung, die im Player gerade läuft
  const [current, setCurrent] = useState<string | null>(null);
  const openStory = (id: string) => {
    const el = document.querySelector<HTMLElement>(`[data-story="${CSS.escape(id)}"]`);
    if (!el) return;
    el.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
    el.classList.remove('cortex-flash');
    void el.offsetWidth;
    el.classList.add('cortex-flash');
  };

  return (
    <PageScroll className="space-y-5">
      <PageHeader
        title="Lagebild"
        subtitle={b ? `Folge ${b.episode ?? '–'} · ${dayLabel(b.date)} · ${b.stories.length} Meldungen` : 'Tägliches News-Update'}
      >
        {data && <Chip tone={live ? 'success' : 'warning'}>{ORIGIN_LABEL[data.origin]}</Chip>}
        {data && data.days.length > 1 && (
          <PillTabs
            label="Tag der Folge"
            value={b?.date ?? ''}
            onChange={(v) => void load(v)}
            options={data.days.slice(0, 5).map((d) => ({ value: d.date, label: dayLabel(d.date) }))}
          />
        )}
      </PageHeader>

      {error && !data && (
        <Card index={0}>
          <CardContent className="py-8 text-center text-sm text-fg-3">
            {error}
            <div className="mt-3">
              <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
                <RefreshCw /> Neu laden
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {data && !live && data.origin !== 'test' && <SetupCard repo={repo} />}

      {b && data && (
        <LagebildStage
          briefing={b}
          base={assetBase(data.origin, pagesUrl, repo)}
          label={data.origin === 'demo' ? 'Demo-Folge' : `Folge ${b.episode ?? '–'}`}
          onScene={setCurrent}
          onOpenStory={openStory}
        />
      )}

      {b && (
        <div
          className={cn('grid grid-cols-1 gap-5 @4xl:grid-cols-2', loading && 'opacity-60 transition-opacity')}
          data-testid="lagebild-stories"
        >
          {b.stories.map((s, i) => (
            <StoryCard
              key={`${b.date}:${s.id}`}
              story={s}
              briefing={b}
              index={i + 2}
              wide={s.format === 'fokus' || s.format === 'aufmacher'}
              playing={current === s.id}
            />
          ))}
        </div>
      )}
      {b?.note && <p className="px-1 text-xs text-fg-3">{b.note}</p>}
    </PageScroll>
  );
}

function SetupCard({ repo }: { repo: string }) {
  const [state, setState] = useState<{ busy: boolean; msg: string | null }>({ busy: false, msg: null });
  const run = async () => {
    if (!window.confirm('Neues Tages-Update im Lagebild-Repo starten? Es dauert ein bis drei Stunden und kostet einige Cent.'))
      return;
    setState({ busy: true, msg: null });
    const res = await fetch('/api/lagebild/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    const d = res ? ((await res.json()) as { message?: string; error?: string }) : { error: 'Keine Verbindung' };
    setState({ busy: false, msg: d.message ?? d.error ?? null });
  };
  return (
    <Card index={0} data-testid="lagebild-setup">
      <CardHeader>
        <CardTitle>
          <KeyRound /> Noch keine täglichen Folgen
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-1 pb-5 text-sm text-fg-2">
        <p>
          Lagebild startet jeden Morgen, überspringt das Update aber, solange im Repo kein Claude-Schlüssel hinterlegt ist. Bis
          dahin zeigt Cortex die letzte vorhandene Folge.
        </p>
        <ol className="list-decimal space-y-1 pl-5 text-xs leading-relaxed marker:text-fg-3">
          <li>In der Anthropic Console einen eigenen Schlüssel für Lagebild anlegen (mit Ausgabelimit).</li>
          <li>
            Im Lagebild-Repo unter{' '}
            <a
              className="text-accent-fg underline underline-offset-2"
              href={`https://github.com/${repo}/settings/secrets/actions`}
              target="_blank"
              rel="noreferrer"
            >
              Settings → Secrets → Actions
            </a>{' '}
            als <code className="font-mono">ANTHROPIC_API_KEY</code> eintragen. Er liegt nur bei GitHub, nicht in Cortex.
          </li>
          <li>Ab dem nächsten Morgen kommt jeden Tag eine neue Folge, oder du startest gleich eine.</li>
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void run()} disabled={state.busy}>
            <RefreshCw /> Folge jetzt starten
          </Button>
          {state.msg && (
            <span className="text-xs text-fg-3" role="status">
              {state.msg}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function StoryCard({
  story: s,
  briefing,
  index,
  wide,
  playing = false,
}: {
  story: LagebildStory;
  briefing: Briefing;
  index: number;
  wide: boolean;
  /** läuft gerade im Player */
  playing?: boolean;
}) {
  const openDock = useShowDock();
  const cat = briefing.categories.find((c) => c.id === s.category);
  const sources = storySources(s);
  const factById = new Map(s.facts.map((f) => [f.id, f]));
  const background = (s.background?.facts ?? []).map((id) => factById.get(id)).filter((f) => f !== undefined);
  const fokus = s.format === 'fokus';

  const ask = () => {
    openDock();
    askAbout(`Was steckt hinter „${s.short}“? Erklär mir den Hintergrund.`, plainHeadline(s.headline), {
      lagebild: { date: briefing.date, story: s.id },
    });
  };

  return (
    <Card
      index={index}
      className={cn(
        'relative scroll-mt-6 overflow-hidden transition-shadow duration-300',
        wide && '@4xl:col-span-2',
        playing && 'ring-2 ring-lavender-ink/60',
      )}
      aria-label={plainHeadline(s.headline)}
      data-testid="lagebild-story"
      data-story={s.id}
      data-playing={playing}
    >
      {/* Farbstreifen der Kategorie (Farbe kommt aus der Folge) */}
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: cat?.color ?? 'var(--lavender)' }} aria-hidden />
      <CardHeader className="flex-wrap items-center gap-2 pl-7">
        <span className="text-xs text-fg-3">{cat?.name ?? s.topic}</span>
        <Chip tone={fokus ? 'accent' : 'neutral'}>{FORMAT_LABEL[s.format] ?? s.format}</Chip>
        {playing && (
          <Chip tone="accent" data-testid="lagebild-now">
            <span className="voice-bars voice-bars-speak" aria-hidden>
              <span />
              <span />
              <span />
            </span>
            Läuft gerade
          </Chip>
        )}
        {s.relevance !== undefined && <Relevance value={s.relevance} />}
        {s.label && <span className="ml-auto text-xs text-fg-3">{s.label.charAt(0) + s.label.slice(1).toLowerCase()}</span>}
      </CardHeader>
      <CardContent className="space-y-4 pt-2 pb-5 pl-7">
        <h2 className={cn('leading-snug font-semibold tracking-[-0.015em] text-balance', fokus ? 'text-2xl' : 'text-xl')}>
          {headlineParts(s.headline).map((p, i) =>
            p.accent ? (
              <span key={i} className="text-accent-fg">
                {p.text}
              </span>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </h2>
        <p className="text-sm leading-relaxed text-fg-2">{s.brief}</p>

        {(s.figure || s.comparison || s.deadline) && (
          <div className="grid gap-3 @lg:grid-cols-3">
            {s.figure && (
              <div className="rounded-tile bg-surface-2 px-4 py-3">
                <p className="tabular text-3xl font-semibold tracking-[-0.02em]">
                  <CountUp
                    value={s.figure.value}
                    decimals={s.figure.dec}
                    prefix={s.figure.prefix ?? ''}
                    suffix={s.figure.suffix ?? ''}
                  />
                </p>
                <p className="mt-1 text-xs text-fg-3">{s.figure.label}</p>
              </div>
            )}
            {s.comparison && <Comparison c={s.comparison} />}
            {s.deadline && (
              <div className="flex items-start gap-3 rounded-tile bg-surface-2 px-4 py-3">
                <CalendarClock className="mt-0.5 size-4 shrink-0 text-fg-3" aria-hidden />
                <div>
                  <p className="text-sm font-medium">
                    {[s.deadline.date ? dayLabel(s.deadline.date) : null, s.deadline.time].filter(Boolean).join(', ')}
                  </p>
                  <p className="text-xs text-fg-3">{s.deadline.label}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {(background.length > 0 || s.timeline?.length || s.actors?.length || s.chain?.length) && (
          <section className="space-y-3 rounded-tile bg-surface-2 p-4" aria-label="Hintergrund" data-testid="lagebild-background">
            <p className="text-xs font-semibold tracking-wide text-fg-2">Hintergrund</p>
            {background.length > 0 && (
              <ul className="space-y-1.5 text-sm">
                {background.map((f) => (
                  <li key={f.id} className="flex gap-2">
                    <span className="mt-0.5 shrink-0 font-mono text-[10px] text-fg-3">{f.id}</span>
                    <span>{f.text}</span>
                  </li>
                ))}
              </ul>
            )}
            {s.timeline && s.timeline.length > 0 && (
              <TimelineView
                spec={{
                  type: 'timeline',
                  title: 'Vorgeschichte',
                  items: s.timeline.map((t) => ({ label: t.label, start: t.date.slice(0, 10) })),
                }}
              />
            )}
            {s.actors && s.actors.length > 0 && (
              <ul className="grid gap-2 @lg:grid-cols-2" aria-label="Wer steht wo">
                {s.actors.map((a, i) => (
                  <li
                    key={a.name}
                    className="stage-in rounded-tile bg-surface px-3 py-2"
                    style={{ animationDelay: `${120 + i * 60}ms` }}
                  >
                    <p className="text-sm font-medium">{a.name}</p>
                    <p className="text-xs text-fg-3">{[a.role, a.position].filter(Boolean).join(' · ')}</p>
                  </li>
                ))}
              </ul>
            )}
            {s.chain && s.chain.length > 0 && (
              <ol className="flex flex-wrap items-center gap-1.5 text-xs" aria-label="Ursache und Wirkung">
                {s.chain.map((c, i) => (
                  <li
                    key={`${c.label}-${i}`}
                    className="stage-in flex items-center gap-1.5"
                    style={{ animationDelay: `${120 + i * 80}ms` }}
                  >
                    {i > 0 && <ArrowRight className="size-3 text-fg-3" aria-hidden />}
                    <span className="rounded-full bg-surface px-2.5 py-1">{c.label}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        <details className="group rounded-tile bg-surface-2/60 px-4 py-2 text-sm">
          <summary className="cursor-pointer list-none py-1 text-xs font-medium text-fg-2 select-none group-open:mb-2">
            Alle geprüften Fakten ({s.facts.length})
          </summary>
          <ul className="space-y-1.5">
            {s.facts.map((f) => (
              <li key={f.id} className="flex gap-2">
                <span className="mt-0.5 shrink-0 font-mono text-[10px] text-fg-3">{f.id}</span>
                <span>
                  {f.text}
                  {f.kind && KIND_LABEL[f.kind] && <span className="ml-1.5 text-[11px] text-fg-3">· {KIND_LABEL[f.kind]}</span>}
                </span>
              </li>
            ))}
          </ul>
        </details>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button size="sm" onClick={ask}>
            <MessageCircleQuestion /> Nachfragen
          </Button>
          <span className="text-xs text-fg-3">Quelle{sources.length > 1 ? 'n' : ''}:</span>
          {sources.map((src) => (
            <a
              key={src.url}
              href={src.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-fg-2 underline decoration-line-strong underline-offset-2 hover:text-fg"
            >
              {src.name}
              {src.date && <span className="text-fg-3">({dayLabel(src.date.slice(0, 10))})</span>}
              <ExternalLink className="size-3" aria-hidden />
            </a>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function Relevance({ value }: { value: number }) {
  const v = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={`Relevanz ${v} von 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={cn('size-1.5 rounded-full', i < v ? 'bg-fg-2' : 'bg-line-strong')} aria-hidden />
      ))}
    </span>
  );
}

function Comparison({ c }: { c: NonNullable<LagebildStory['comparison']> }) {
  const max = Math.max(...c.items.map((i) => Math.abs(i.value)), 1);
  const fmt = (n: number) =>
    new Intl.NumberFormat('de-AT', { minimumFractionDigits: c.dec, maximumFractionDigits: c.dec }).format(n);
  return (
    <div
      className="rounded-tile bg-surface-2 px-4 py-3"
      role="img"
      aria-label={`${c.label}: ${c.items.map((i) => `${i.label} ${fmt(i.value)}${c.unit}`).join(', ')}`}
    >
      <p className="mb-2 text-xs text-fg-3">{c.label}</p>
      <ul className="space-y-1.5" aria-hidden>
        {c.items.map((i, k) => (
          <li key={i.label} className="flex items-center gap-2 text-xs">
            <span className="w-12 shrink-0 truncate text-fg-2">{i.label}</span>
            <span className="relative h-2 flex-1 rounded-full bg-surface">
              <span
                className="chart-span absolute inset-y-0 left-0 rounded-full bg-lavender-ink"
                style={{ width: `${(Math.abs(i.value) / max) * 100}%`, '--k': k } as React.CSSProperties}
              />
            </span>
            <span className="tabular w-16 shrink-0 text-right">
              {fmt(i.value)}
              {c.unit}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
