'use client';

import { useRef } from 'react';
import { useIndicator } from '@/lib/use-indicator';
import { cn } from '@/lib/utils';

// Pill-Tabs (Vorlage C): aktive Pill Ink mit weißem Text, die anderen nur gedämpfter Text.
// Eine Ink-Pill gleitet per translate zwischen den Optionen (CSS-Übergang, unterbrechbar).
export interface PillOption {
  value: string;
  label: string;
  count?: number;
  dot?: string;
}

export function PillTabs({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: PillOption[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  const box = useIndicator(group, '[aria-pressed="true"]', value);
  return (
    <div
      ref={group}
      role="group"
      aria-label={label}
      className={cn('no-scrollbar relative flex items-center gap-1 overflow-x-auto', className)}
    >
      <span
        aria-hidden
        className={cn('absolute top-0 left-0 h-8 rounded-full bg-ink dark:bg-primary', box.animate && 'pill-move')}
        style={{ translate: `${box.x}px ${box.y}px`, width: box.width, opacity: box.ready ? 1 : 0 }}
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-ui font-medium transition-colors duration-150',
              active ? 'text-ink-fg dark:text-primary-fg' : 'text-fg-3 hover:text-fg',
              // Bis zur ersten Messung (Server-HTML) trägt die aktive Option ihren Hintergrund selbst
              active && !box.ready && 'bg-ink dark:bg-primary',
            )}
          >
            {o.dot && <span aria-hidden className="size-1.5 rounded-full" style={{ background: o.dot }} />}
            <span>{o.label}</span>
            {o.count !== undefined && <span className={cn('tabular', active ? 'opacity-70' : 'text-fg-3')}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
