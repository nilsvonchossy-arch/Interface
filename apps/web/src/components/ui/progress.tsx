import * as React from 'react';
import { cn } from '@/lib/utils';

// Fortschrittsbalken: Spur in Linienfarbe, Füllung füllt sich beim Einblenden von links (grow-x, 700 ms).
function Progress({
  value,
  className,
  tone = 'lavender',
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & { value: number; tone?: 'lavender' | 'ink' | 'pink' }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-line', className)}
      {...props}
    >
      <div
        className={cn(
          'grow-x h-full rounded-full transition-[width] duration-500 ease-out',
          tone === 'ink' ? 'bg-ink dark:bg-primary' : tone === 'pink' ? 'bg-pink' : 'bg-lavender',
        )}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

export { Progress };
