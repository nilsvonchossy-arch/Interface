import * as React from 'react';
import { cn } from '@/lib/utils';

// Ring (Vorlage D): zeichnet sich beim Einblenden (1,1 s, Expo), ändert sich danach weich.
function Donut({
  value,
  size = 56,
  stroke = 6,
  className,
  children,
  label,
}: {
  /** 0–100 */
  value: number;
  size?: number;
  stroke?: number;
  className?: string;
  children?: React.ReactNode;
  label: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  const r = 50 - stroke;
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth={stroke * 2} />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke * 2}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - v}
          className="draw-ring text-ink transition-[stroke-dashoffset] duration-500 ease-out dark:text-lavender"
          style={{ opacity: v === 0 ? 0 : 1 }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  );
}

export { Donut };
