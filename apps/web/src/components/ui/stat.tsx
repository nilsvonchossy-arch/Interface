import * as React from 'react';
import { cn } from '@/lib/utils';

// Kennzahl-Kachel: Label, Wert, Zusatz (Trend oder Kontext).
function Stat({
  label,
  value,
  hint,
  trend,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  trend?: 'up' | 'down' | 'flat';
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-xl border bg-surface px-4 py-3', className)}>
      <span className="text-xs text-fg-3">{label}</span>
      <span className="tabular text-2xl font-semibold tracking-tight">{value}</span>
      {hint && (
        <span
          className={cn(
            'text-xs',
            trend === 'up' && 'text-success',
            trend === 'down' && 'text-danger',
            (!trend || trend === 'flat') && 'text-fg-3',
          )}
        >
          {hint}
        </span>
      )}
    </div>
  );
}

export { Stat };
