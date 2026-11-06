import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Tooltip nach der Design-Vorlage: dunkle Ink-Pill, 12 px, Radius 8, erscheint sofort beim Hover oder Fokus; auf Touch-Geräten nicht beim Fokus (sonst bleibt er nach dem Antippen stehen). Kein :has(), das kostet bei Count-ups Rechenzeit
 * (140 ms, Deckkraft und leichtes Zoomen). Reines CSS, kein JavaScript.
 */
export function Tip({
  label,
  side = 'top',
  align = 'center',
  hidden = false,
  children,
  className,
}: {
  label: string;
  side?: 'top' | 'bottom';
  /** Am Rand eines Containers: an der linken (start) oder rechten (end) Kante ausrichten, damit nichts abgeschnitten wird */
  align?: 'center' | 'start' | 'end';
  /** Vorübergehend nicht zeigen (z. B. solange das Mikrofon zuhört und der Tooltip den Text verdecken würde) */
  hidden?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-50 scale-96 rounded-lg bg-ink px-2 py-1 text-xs whitespace-nowrap text-ink-fg opacity-0 transition-[opacity,scale] duration-(--dur-tooltip) ease-out group-hover/tip:scale-100 group-hover/tip:opacity-100 [@media(hover:hover)]:group-focus-within/tip:scale-100 [@media(hover:hover)]:group-focus-within/tip:opacity-100 dark:ring-1 dark:ring-line-strong',
          side === 'top' ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]',
          align === 'center' && 'left-1/2 -translate-x-1/2',
          align === 'start' && 'left-0 origin-bottom-left',
          align === 'end' && 'right-0 origin-bottom-right',
          hidden && 'hidden',
        )}
      >
        {label}
      </span>
    </span>
  );
}
