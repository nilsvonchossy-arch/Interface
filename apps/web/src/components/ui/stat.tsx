import * as React from 'react';
import { cn } from '@/lib/utils';
import { Card } from './card';

// Kennzahl-Karte (Vorlage B): kleines Icon im Lavendel-Kreis, Label, große Zahl (46 px, tabular).
function Stat({
  label,
  icon,
  value,
  hint,
  trend,
  index = 0,
  className,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  trend?: 'up' | 'down' | 'flat';
  index?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card index={index} className={cn('min-h-40 px-6 py-5', className)}>
      <div className="reveal-in-card flex items-center gap-2 text-ui text-fg-2" style={{ '--j': 0 } as React.CSSProperties}>
        {icon && (
          <span className="flex size-7 items-center justify-center rounded-full bg-accent-soft text-accent-fg [&_svg]:size-3.5">
            {icon}
          </span>
        )}
        {label}
      </div>
      <div className="reveal-in-card mt-3 flex items-end justify-between gap-4" style={{ '--j': 1 } as React.CSSProperties}>
        <div className="min-w-0">
          <div className="tabular text-metric font-semibold whitespace-nowrap">{value}</div>
          {hint && (
            <p
              className={cn(
                'mt-2 text-xs',
                trend === 'up' ? 'text-success-fg' : trend === 'down' ? 'text-danger-fg' : 'text-fg-3',
              )}
            >
              {hint}
            </p>
          )}
        </div>
        {children}
      </div>
    </Card>
  );
}

export { Stat };
