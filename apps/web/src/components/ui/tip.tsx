import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Tooltip nach der Design-Vorlage: dunkle Ink-Pill, 12 px, Radius 8, erscheint sofort beim Hover oder Fokus
 * (140 ms, Deckkraft und leichtes Zoomen). Reines CSS, kein JavaScript.
 */
export function Tip({
  label,
  side = 'top',
  children,
  className,
}: {
  label: string;
  side?: 'top' | 'bottom';
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 scale-96 rounded-lg bg-ink px-2 py-1 text-xs whitespace-nowrap text-ink-fg opacity-0 transition-[opacity,scale] duration-(--dur-tooltip) ease-out group-focus-within/tip:scale-100 group-focus-within/tip:opacity-100 group-hover/tip:scale-100 group-hover/tip:opacity-100 dark:ring-1 dark:ring-line-strong',
          side === 'top' ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]',
        )}
      >
        {label}
      </span>
    </span>
  );
}
