import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

// Chip: kleine Kennzeichnung (Typ, Status, Filter). Als Button nutzbar, dann mit aria-pressed.
const chipVariants = cva(
  'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md border px-2 text-xs whitespace-nowrap transition-colors duration-(--duration-fast) [&_svg]:size-3.5',
  {
    variants: {
      tone: {
        neutral: 'border-line bg-transparent text-fg-2',
        accent: 'border-transparent bg-accent-soft text-accent-fg',
        success: 'border-transparent bg-success/12 text-success',
        warning: 'border-transparent bg-warning/12 text-warning',
        danger: 'border-transparent bg-danger/12 text-danger',
        info: 'border-transparent bg-info/12 text-info',
      },
      interactive: {
        true: 'cursor-pointer hover:bg-surface-2 hover:text-fg aria-pressed:border-line-strong aria-pressed:bg-surface-2 aria-pressed:text-fg',
        false: '',
      },
    },
    defaultVariants: { tone: 'neutral', interactive: false },
  },
);

type ChipProps = VariantProps<typeof chipVariants> & {
  /** Farbiger Punkt vor dem Text, z. B. Typ-Farbe. */
  dot?: string;
  /** Zahl am Ende, z. B. Anzahl Treffer. */
  count?: number;
};

function Chip({ className, tone, dot, count, children, ...props }: React.ComponentProps<'span'> & ChipProps) {
  return (
    <span data-slot="chip" className={cn(chipVariants({ tone, interactive: false }), className)} {...props}>
      {dot && <span aria-hidden className="size-1.5 rounded-full" style={{ background: dot }} />}
      {children}
      {count !== undefined && <span className="tabular text-fg-3">{count}</span>}
    </span>
  );
}

function ChipButton({ className, tone, dot, count, children, ...props }: React.ComponentProps<'button'> & ChipProps) {
  return (
    <button type="button" data-slot="chip" className={cn(chipVariants({ tone, interactive: true }), className)} {...props}>
      {dot && <span aria-hidden className="size-1.5 rounded-full" style={{ background: dot }} />}
      {children}
      {count !== undefined && <span className="tabular text-fg-3">{count}</span>}
    </button>
  );
}

export { Chip, ChipButton, chipVariants };
