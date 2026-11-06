'use client';

// Bausteine der Bühne außer dem Chart: Kennzahlen, Tabelle, Zeitachse, Wissensgraph, Medien.
// Bewegung nur über Transform, Deckkraft und Unschärfe (Design System).

import type { GraphSpec, KpisSpec, MediaSpec, TableSpec, TimelineSpec } from '@cortex/ai/visuals';
import { youtubeId } from '@cortex/ai/youtube';
import { ArrowDown, ArrowUp, ImageIcon, Play } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { CountUp } from '@/components/ui/count-up';
import { brainHref, todayIso } from '@/lib/format';
import { cn } from '@/lib/utils';
import { decimalsFor, fmtNumber, fmtPercent, unitLabel } from './format';

type Kpi = KpisSpec['items'][number];

export function KpiTile({ item, index = 0 }: { item: Kpi; index?: number }) {
  const unit = unitLabel(item.unit);
  return (
    <div className="stage-in rounded-tile bg-surface-2 px-4 py-3" style={{ animationDelay: `${120 + index * 60}ms` }}>
      <p className="truncate text-xs text-fg-3">{item.label}</p>
      <p className="tabular mt-1 text-2xl font-semibold tracking-[-0.02em] whitespace-nowrap">
        {typeof item.value === 'number' ? (
          <CountUp value={item.value} decimals={Math.min(2, decimalsFor(item.value))} suffix={unit ? ` ${unit}` : ''} />
        ) : (
          <>
            {item.value}
            {unit && <span className="ml-1 text-base text-fg-2">{unit}</span>}
          </>
        )}
      </p>
      <div className="mt-1 flex min-h-5 items-center gap-1.5">
        {item.delta !== undefined && (
          <Chip tone={item.delta >= 0 ? 'success' : 'danger'} className="h-5 px-2 text-[11px]">
            {item.delta >= 0 ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}
            {fmtPercent(item.delta)}
          </Chip>
        )}
        {item.hint && <span className="truncate text-xs text-fg-3">{item.hint}</span>}
      </div>
    </div>
  );
}

export function KpiGrid({ spec }: { spec: KpisSpec }) {
  return (
    <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3">
      {spec.items.map((item, i) => (
        <KpiTile key={`${item.label}-${i}`} item={item} index={i} />
      ))}
    </div>
  );
}

export function TableView({ spec }: { spec: TableSpec }) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const rows = useMemo(() => {
    if (!sort) return spec.rows;
    return [...spec.rows].sort((a, b) => {
      const x = a[sort.key] ?? null;
      const y = b[sort.key] ?? null;
      if (x === null) return 1;
      if (y === null) return -1;
      const r =
        typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'de', { numeric: true });
      return r * sort.dir;
    });
  }, [spec.rows, sort]);

  return (
    <div className="max-h-[420px] overflow-auto rounded-tile bg-surface-2">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface-2">
          <tr>
            {spec.columns.map((c) => {
              const active = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
                  className={cn('px-3 py-2 font-medium text-fg-2', c.align === 'right' ? 'text-right' : 'text-left')}
                >
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-md hover:text-fg"
                    onClick={() => setSort(active ? { key: c.key, dir: sort.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 })}
                  >
                    {c.label}
                    {active &&
                      (sort.dir === 1 ? (
                        <ArrowUp className="size-3" aria-hidden />
                      ) : (
                        <ArrowDown className="size-3" aria-hidden />
                      ))}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="stage-in" style={{ animationDelay: `${100 + Math.min(i, 12) * 30}ms` }}>
              {spec.columns.map((c) => {
                const v = r[c.key];
                return (
                  <td
                    key={c.key}
                    className={cn(
                      'px-3 py-2 align-top',
                      c.align === 'right' || typeof v === 'number' ? 'tabular text-right' : '',
                    )}
                  >
                    {v === null || v === undefined ? '–' : typeof v === 'number' ? fmtNumber(v, Math.min(2, decimalsFor(v))) : v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="px-3 py-4 text-sm text-fg-3">Keine Einträge.</p>}
    </div>
  );
}

const TONE: Record<NonNullable<TimelineSpec['items'][number]['tone']>, string> = {
  accent: 'bg-lavender',
  success: 'bg-mint',
  warning: 'bg-[#f7e7c6] dark:bg-warning/40',
  danger: 'bg-pink',
  info: 'bg-sky',
};

const dayMs = 86_400_000;
const dayOf = (iso: string) => Date.parse(`${iso.slice(0, 10)}T12:00:00Z`);
const shortDay = (ms: number) => new Intl.DateTimeFormat('de-AT', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(ms);

export function TimelineView({ spec }: { spec: TimelineSpec }) {
  const items = [...spec.items].sort((a, b) => a.start.localeCompare(b.start));
  const start = Math.min(...items.map((i) => dayOf(i.start)));
  const end = Math.max(...items.map((i) => dayOf(i.end ?? i.start))) + dayMs;
  const span = Math.max(end - start, 7 * dayMs);
  const pos = (ms: number) => ((ms - start) / span) * 100;
  const today = dayOf(todayIso());
  const showToday = today >= start && today <= start + span;

  return (
    <div className="relative">
      <div className="relative ml-[38%] h-5 text-[10px] text-fg-3" aria-hidden>
        {[0, 0.5, 1].map((f) => (
          // Ränder bündig, damit Anfang und Ende nicht abgeschnitten werden
          <span
            key={f}
            className={cn('absolute whitespace-nowrap', f === 0 ? '' : f === 1 ? '-translate-x-full' : '-translate-x-1/2')}
            style={{ left: `${f * 100}%` }}
          >
            {shortDay(start + f * span)}
          </span>
        ))}
      </div>
      <ol className="space-y-1.5">
        {items.map((it, k) => {
          const s = pos(dayOf(it.start));
          const e = it.end ? pos(dayOf(it.end) + dayMs) : s;
          const range = it.end && it.end > it.start;
          return (
            <li key={`${it.label}-${k}`} className="flex items-center gap-3 text-sm">
              <span className="w-[38%] min-w-0 shrink-0 truncate" title={it.label}>
                {it.label}
                {it.group && <span className="ml-1 text-xs text-fg-3">· {it.group}</span>}
              </span>
              <span className="relative h-6 flex-1 rounded-full bg-surface-2">
                {range ? (
                  <span
                    className={cn('chart-span absolute inset-y-1 rounded-full', TONE[it.tone ?? 'accent'])}
                    style={{ left: `${s}%`, width: `${Math.max(1.5, e - s)}%`, '--k': k } as React.CSSProperties}
                  />
                ) : (
                  <span
                    className={cn(
                      'stage-in absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface',
                      TONE[it.tone ?? 'accent'],
                    )}
                    style={{ left: `${s}%`, animationDelay: `${160 + k * 40}ms` }}
                  />
                )}
                <span className="sr-only">
                  {it.start}
                  {it.end ? ` bis ${it.end}` : ''}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {showToday && (
        <span
          className="pointer-events-none absolute top-5 bottom-0 w-px bg-danger-fg/60"
          style={{ left: `calc(38% + 12px + (100% - 38% - 12px) * ${pos(today) / 100})` }}
          aria-hidden
        />
      )}
    </div>
  );
}

/** Wissensgraph ohne Physik: Mitte, darum die direkten Nachbarn, außen die zweite Ebene. */
export function GraphView({ spec, height = 320 }: { spec: GraphSpec; height?: number }) {
  const layout = useMemo(() => {
    const center = spec.center ?? spec.nodes[0]?.id ?? '';
    const adj = new Map<string, Set<string>>();
    for (const e of spec.edges) {
      if (!adj.has(e.source)) adj.set(e.source, new Set());
      if (!adj.has(e.target)) adj.set(e.target, new Set());
      adj.get(e.source)!.add(e.target);
      adj.get(e.target)!.add(e.source);
    }
    const level = new Map([[center, 0]]);
    const parent = new Map<string, string>();
    let frontier = [center];
    while (frontier.length) {
      const next: string[] = [];
      for (const p of frontier)
        for (const q of adj.get(p) ?? [])
          if (!level.has(q)) {
            level.set(q, (level.get(p) ?? 0) + 1);
            parent.set(q, p);
            next.push(q);
          }
      frontier = next;
    }
    for (const n of spec.nodes) if (!level.has(n.id)) level.set(n.id, 2);
    const ring1 = spec.nodes.filter((n) => level.get(n.id) === 1);
    const ring2 = spec.nodes.filter((n) => (level.get(n.id) ?? 2) >= 2);
    const pos = new Map<string, { x: number; y: number; angle: number }>();
    pos.set(center, { x: 0, y: 0, angle: 0 });
    ring1.forEach((n, i) => {
      const a = (i / Math.max(ring1.length, 1)) * Math.PI * 2 - Math.PI / 2;
      pos.set(n.id, { x: Math.cos(a) * 0.42, y: Math.sin(a) * 0.42, angle: a });
    });
    ring2.forEach((n, i) => {
      const base = pos.get(parent.get(n.id) ?? '')?.angle;
      const a = base !== undefined ? base + ((i % 3) - 1) * 0.22 : (i / Math.max(ring2.length, 1)) * Math.PI * 2;
      pos.set(n.id, { x: Math.cos(a) * 0.82, y: Math.sin(a) * 0.82, angle: a });
    });
    return { center, pos, level };
  }, [spec]);

  const w = 100;
  const h = (height / 560) * 100;
  const px = (v: number) => 50 + v * 46;
  const py = (v: number) => h / 2 + v * (h / 2 - 6);

  return (
    <div className="relative w-full" style={{ height }}>
      <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 size-full" aria-hidden>
        {spec.edges.map((e, i) => {
          const a = layout.pos.get(e.source);
          const b = layout.pos.get(e.target);
          if (!a || !b) return null;
          return (
            <line
              key={i}
              x1={px(a.x)}
              y1={py(a.y)}
              x2={px(b.x)}
              y2={py(b.y)}
              stroke="var(--line-strong)"
              strokeWidth={0.25}
              className="stage-in"
              style={{ animationDelay: `${200 + i * 15}ms` }}
            />
          );
        })}
      </svg>
      <ul aria-label={`${spec.title}: ${spec.nodes.length} Notizen`}>
        {spec.nodes.map((n, i) => {
          const p = layout.pos.get(n.id);
          if (!p) return null;
          const center = n.id === layout.center;
          return (
            <li
              key={n.id}
              className="stage-in absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${px(p.x)}%`, top: `${(py(p.y) / h) * 100}%`, animationDelay: `${120 + i * 25}ms` }}
            >
              <Link
                href={brainHref(n.id)}
                className={cn(
                  'block max-w-36 truncate rounded-full px-2.5 py-1 text-xs transition-colors',
                  center
                    ? 'bg-ink font-medium text-ink-fg'
                    : (layout.level.get(n.id) ?? 2) === 1
                      ? 'bg-lavender-soft text-fg hover:bg-lavender'
                      : 'bg-surface-2 text-fg-2 hover:text-fg',
                )}
                title={n.label}
              >
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Bild oder YouTube, erst nach Klick geladen: Vorher geht keine Anfrage an fremde Server. */
export function MediaView({ spec }: { spec: MediaSpec }) {
  const [load, setLoad] = useState(false);
  const host = (() => {
    try {
      return new URL(spec.url).hostname;
    } catch {
      return 'unbekannt';
    }
  })();
  const yt = spec.kind === 'youtube' ? youtubeId(spec.url) : null;

  if (!load) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-tile bg-surface-2 p-6 text-center">
        {spec.kind === 'youtube' ? (
          <Play className="size-6 text-fg-3" aria-hidden />
        ) : (
          <ImageIcon className="size-6 text-fg-3" aria-hidden />
        )}
        <p className="text-xs text-fg-3">Externe Quelle: {host}</p>
        <Button size="sm" variant="outline" onClick={() => setLoad(true)}>
          {spec.kind === 'youtube' ? 'Video laden' : 'Bild laden'}
        </Button>
      </div>
    );
  }
  return (
    <figure className="space-y-2">
      {spec.kind === 'youtube' && yt ? (
        <iframe
          className="aspect-video w-full rounded-tile"
          src={`https://www.youtube-nocookie.com/embed/${yt}`}
          title={spec.title}
          allow="encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : spec.kind === 'image' ? (
        // eslint-disable-next-line @next/next/no-img-element -- externe Adresse, bewusst ohne Next-Bildserver
        <img
          src={spec.url}
          alt={spec.caption ?? spec.title}
          referrerPolicy="no-referrer"
          className="w-full rounded-tile object-contain"
        />
      ) : (
        <p className="text-sm text-danger-fg">Diese Adresse ist kein YouTube-Video.</p>
      )}
      {spec.caption && <figcaption className="text-xs text-fg-3">{spec.caption}</figcaption>}
    </figure>
  );
}
