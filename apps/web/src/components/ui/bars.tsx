import * as React from 'react';
import { cn } from '@/lib/utils';

// Balkendiagramm (Vorlage B): runde Säulen, wachsen beim Einblenden von unten (scaleY, 50 ms Versatz).
// Hervorgehobener Balken in Lavendel mit Wert-Pill, übrige in Rosa.
function Bars({
  items,
  max = 100,
  height = 88,
  className,
  label,
}: {
  items: { label: string; value: number; highlight?: boolean; display?: string }[];
  max?: number;
  height?: number;
  className?: string;
  /** Zugänglicher Name, z. B. „Fortschritt der Ziele“. */
  label: string;
}) {
  return (
    <div
      role="img"
      aria-label={`${label}: ${items.map((i) => `${i.label} ${i.display ?? i.value}`).join(', ')}`}
      className={cn('flex shrink-0 items-end gap-1.5', className)}
    >
      {items.map((item, k) => (
        <div key={item.label} className="flex w-6 flex-col items-center gap-1.5" aria-hidden>
          <div className="relative w-full overflow-visible rounded-full bg-surface-2" style={{ height }}>
            <div
              className={cn('grow-y absolute inset-x-0 bottom-0 rounded-full', item.highlight ? 'bg-lavender' : 'bg-pink')}
              style={{ height: `${Math.max(6, (item.value / max) * 100)}%`, '--k': k } as React.CSSProperties}
            >
              {item.highlight && (
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-ink-fg">
                  {item.display ?? item.value}
                </span>
              )}
            </div>
          </div>
          <span className="max-w-12 truncate text-[10px] text-fg-3">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export { Bars };
