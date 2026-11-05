'use client';

// Angepinnte Karten auf Heute (Dashboard). Kommen aus outputs/cortex/dashboard.md; Kurs-Charts mit frischen Daten.
// Lädt erst im Browser, damit Heute nicht auf Marktdaten warten muss.

import type { VisualSpec } from '@cortex/ai/visuals';
import { Pin } from 'lucide-react';
import { useVaultData } from '@/lib/use-vault-data';
import { unpinVisual, VisualCard } from './visual-card';

interface Data {
  cards: { id: string; pinnedAt: string; visual: VisualSpec }[];
}

export function PinnedCards({ expected }: { expected: number }) {
  const { data, reload } = useVaultData<Data | null>('/api/dashboard', null);
  const cards = data?.cards ?? null;
  if (cards && cards.length === 0) return null;

  return (
    <section aria-labelledby="angepinnt" className="space-y-3" data-testid="pinned">
      <h2 id="angepinnt" className="flex items-center gap-2 px-1 text-lg font-semibold tracking-[-0.01em]">
        <Pin className="size-4 text-fg-3" aria-hidden /> Angepinnt
      </h2>
      <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
        {cards
          ? cards.map((c, i) => (
              <VisualCard
                key={c.id}
                visual={{ ...c.visual, id: c.id }}
                className="stage-in"
                style={{ animationDelay: `${i * 60}ms` }}
                onUnpin={async () => {
                  const ok = await unpinVisual(c.id);
                  if (ok) void reload();
                  return ok;
                }}
              />
            ))
          : Array.from({ length: expected }, (_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-card bg-surface/60" aria-hidden />
            ))}
      </div>
    </section>
  );
}
