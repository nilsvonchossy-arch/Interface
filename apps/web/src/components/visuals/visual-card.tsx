'use client';

// Eine Karte der Bühne: Titel, Untertitel, Pin/Lösen, Schließen und der passende Baustein.

import type { ChartSpec, Visual, VisualSpec } from '@cortex/ai/visuals';
import { Check, Pin, PinOff, X } from 'lucide-react';
import { useState } from 'react';
import { Tip } from '@/components/ui/tip';
import { cn } from '@/lib/utils';
import { GraphView, KpiTile, KpiGrid, MediaView, TableView, TimelineView } from './blocks';
import { Chart } from './chart';

export function VisualView({ visual, chartHeight }: { visual: VisualSpec; chartHeight?: number }) {
  switch (visual.type) {
    case 'chart':
      return <ChartBlock spec={visual} {...(chartHeight ? { height: chartHeight } : {})} />;
    case 'kpis':
      return <KpiGrid spec={visual} />;
    case 'table':
      return <TableView spec={visual} />;
    case 'timeline':
      return <TimelineView spec={visual} />;
    case 'graph':
      return <GraphView spec={visual} />;
    case 'media':
      return <MediaView spec={visual} />;
  }
}

function ChartBlock({ spec, height }: { spec: ChartSpec; height?: number }) {
  const pts = spec.series?.[0]?.points ?? [];
  const trend = spec.source && pts.length > 1 ? (pts.at(-1)!.v >= pts[0]!.v ? 'up' : 'down') : null;
  if (!spec.series && !spec.candles) {
    return <p className="py-8 text-center text-sm text-fg-3">Kurse gerade nicht abrufbar.</p>;
  }
  return (
    <div className="space-y-3">
      {spec.kpis && spec.kpis.length > 0 && (
        <div className="grid grid-cols-2 gap-2 @md:grid-cols-4">
          {spec.kpis.map((k, i) => (
            <KpiTile key={k.label} item={k} index={i} />
          ))}
        </div>
      )}
      <Chart spec={spec} trend={trend} {...(height ? { height } : {})} />
    </div>
  );
}

const iconButton =
  'flex size-8 items-center justify-center rounded-full text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-45';

export function VisualCard({
  visual,
  onClose,
  onPin,
  onUnpin,
  className,
  style,
}: {
  visual: Visual | (VisualSpec & { id: string });
  onClose?: () => void;
  /** Gibt true zurück, wenn das Anpinnen geklappt hat */
  onPin?: () => Promise<boolean>;
  onUnpin?: () => Promise<boolean>;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [pin, setPin] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const subtitle = 'subtitle' in visual ? visual.subtitle : undefined;

  const run = async (fn: () => Promise<boolean>) => {
    setPin('busy');
    setPin((await fn()) ? 'done' : 'error');
  };

  return (
    <section
      aria-label={visual.title}
      data-testid="visual"
      data-type={visual.type}
      className={cn('@container rounded-card bg-surface p-5 shadow-card dark:ring-1 dark:ring-line', className)}
      style={style}
    >
      <header className="mb-4 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-semibold tracking-[-0.01em] break-words">{visual.title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-fg-3">{subtitle}</p>}
        </div>
        {onPin && (
          <Tip
            label={pin === 'done' ? 'Angepinnt auf Heute' : pin === 'error' ? 'Anpinnen fehlgeschlagen' : 'Auf Heute anpinnen'}
          >
            <button
              type="button"
              className={cn(iconButton, pin === 'done' && 'text-success-fg', pin === 'error' && 'text-danger-fg')}
              aria-label={pin === 'done' ? 'Angepinnt' : 'Anpinnen'}
              disabled={pin === 'busy' || pin === 'done'}
              onClick={() => void run(onPin)}
            >
              {pin === 'done' ? <Check className="size-4" /> : <Pin className="size-4" />}
            </button>
          </Tip>
        )}
        {onUnpin && (
          <Tip label="Von Heute lösen">
            <button
              type="button"
              className={iconButton}
              aria-label="Lösen"
              disabled={pin === 'busy'}
              onClick={() => void run(onUnpin)}
            >
              <PinOff className="size-4" />
            </button>
          </Tip>
        )}
        {onClose && (
          <button type="button" className={iconButton} aria-label={`${visual.title} schließen`} onClick={onClose}>
            <X className="size-4" />
          </button>
        )}
      </header>
      <VisualView visual={visual} />
    </section>
  );
}

/** Anpinnen über die API (schreibt mit Commit in outputs/cortex/dashboard.md). */
export async function pinVisual(visual: VisualSpec): Promise<boolean> {
  // ID und Zeit der Bühne gehören nicht in die Karte; der Server vergibt eine eigene ID.
  const spec: Partial<Visual> = { ...visual };
  delete spec.id;
  delete spec.createdAt;
  try {
    const res = await fetch('/api/dashboard', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op: 'pin', visual: spec }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function unpinVisual(id: string): Promise<boolean> {
  try {
    const res = await fetch('/api/dashboard', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op: 'unpin', id }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
