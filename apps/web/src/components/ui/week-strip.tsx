import { cn } from '@/lib/utils';

// Kalender-Wochenleiste (Vorlage A): Tage als schmale Spalten, heute als hohe Ink-Pill mit weißer Schrift.
export function WeekStrip({ days }: { days: { label: string; date: number; today?: boolean; busy?: boolean }[] }) {
  return (
    <ol className="grid grid-cols-7 gap-1" aria-label="Diese Woche">
      {days.map((d) => (
        <li
          key={`${d.label}-${d.date}`}
          aria-current={d.today ? 'date' : undefined}
          className={cn(
            'relative flex flex-col items-center gap-1 rounded-full py-2.5 text-center',
            d.today ? 'bg-ink text-ink-fg dark:bg-primary dark:text-primary-fg' : 'text-fg-2',
          )}
        >
          <span className={cn('text-2xs', d.today ? 'opacity-80' : 'text-fg-3')}>{d.label}</span>
          <span className="tabular text-sm font-semibold">{d.date}</span>
          {d.busy && !d.today && <span aria-hidden className="absolute bottom-1 size-1 rounded-full bg-lavender-ink" />}
        </li>
      ))}
    </ol>
  );
}
