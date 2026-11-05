'use client';

// Die Bühne: Fläche über dem Inhalt, links vom KI-Dock (Desktop). Auf dem Handy liegt sie über allem, auch über dem
// KI-Blatt; Schließen führt zurück zum Chat. Escape schließt.

import { Sparkles, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { closeStage, removeFromStage, useStage } from '@/lib/stage-store';
import { pinVisual, VisualCard } from './visual-card';

export function Stage({ variant = 'main' }: { variant?: 'main' | 'sheet' }) {
  const open = useStage((s) => s.open);
  const items = useStage((s) => s.items);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeStage();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Neue Karte: nach oben scrollen, damit sie zu sehen ist
  const topId = items[0]?.id;
  useEffect(() => {
    panel.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [topId]);

  if (!open || items.length === 0) return null;

  return (
    <div
      className={
        variant === 'main'
          ? 'absolute inset-0 z-20 hidden lg:block'
          : 'absolute inset-0 z-20 overflow-hidden rounded-t-card bg-bg lg:hidden'
      }
      data-testid="stage"
      data-variant={variant}
    >
      {/* Schleier über dem Inhalt: Klick schließt */}
      {variant === 'main' && (
        <button
          type="button"
          aria-label="Bühne schließen"
          tabIndex={-1}
          className="absolute inset-0 bg-bg/55"
          onClick={closeStage}
        />
      )}
      <div
        ref={panel}
        role="region"
        aria-label="Bühne"
        className={
          variant === 'main'
            ? 'stage-panel-in absolute inset-y-0 right-0 flex w-full max-w-[min(720px,100%)] flex-col gap-4 overflow-y-auto p-6'
            : 'stage-panel-in absolute inset-0 flex flex-col gap-4 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]'
        }
      >
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-lavender-soft text-ink" aria-hidden>
            <Sparkles className="size-4" />
          </span>
          <p className="text-sm font-medium text-fg-2">Bühne</p>
          <button
            type="button"
            onClick={closeStage}
            aria-label="Bühne schließen"
            className="ml-auto flex size-9 items-center justify-center rounded-full bg-surface text-fg-2 shadow-card transition-colors hover:text-fg"
          >
            <X className="size-4" />
          </button>
        </div>
        {items.map((v, i) => (
          <VisualCard
            key={v.id}
            visual={v}
            className="stage-in"
            style={{ animationDelay: `${i === 0 ? 60 : 0}ms` }}
            onPin={() => pinVisual(v)}
            onClose={() => removeFromStage(v.id)}
          />
        ))}
      </div>
    </div>
  );
}
