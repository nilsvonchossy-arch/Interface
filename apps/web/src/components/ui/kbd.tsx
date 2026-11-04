'use client';

import * as React from 'react';
import { useIsMac } from '@/lib/platform';
import { cn } from '@/lib/utils';

// Tastenkürzel. "mod" wird auf dem Mac zu ⌘, sonst zu Strg.
function Kbd({ keys, className }: { keys: string[]; className?: string }) {
  const mac = useIsMac();
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)}>
      {keys.map((k) => (
        <kbd
          key={k}
          className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line-strong bg-surface-2/60 px-1 font-sans text-[10px] font-medium text-fg-3"
        >
          {k === 'mod' ? (mac ? '⌘' : 'Strg') : k}
        </kbd>
      ))}
    </span>
  );
}

export { Kbd };
