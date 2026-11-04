import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

// Chip: kleine, voll gerundete Kennzeichnung (Status, Kontext). Ohne Linie, Farbe als Fläche.
const chipVariants = cva(
  'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-2 text-fg-2',
        accent: 'bg-accent-soft text-accent-fg',
        success: 'bg-mint text-success-fg dark:bg-success/15',
        warning: 'bg-[#f7e7c6] text-warning-fg dark:bg-warning/15',
        danger: 'bg-pink-soft text-danger-fg dark:bg-danger/15',
        info: 'bg-sky text-info-fg dark:bg-info-fg/15',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

type ChipProps = VariantProps<typeof chipVariants> & {
  /** Farbiger Punkt vor dem Text, z. B. Typ-Farbe oder Status „verfügbar“. */
  dot?: string;
};

function Chip({ className, tone, dot, children, ...props }: React.ComponentProps<'span'> & ChipProps) {
  return (
    <span data-slot="chip" className={cn(chipVariants({ tone }), className)} {...props}>
      {dot && <span aria-hidden className="size-1.5 rounded-full" style={{ background: dot }} />}
      {children}
    </span>
  );
}

/** Typ-Badge auf Kacheln („Klima“, „Doc“): Ink-Pill, 11 px, weiß. */
function Badge({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="badge"
      className={cn('inline-flex h-5 items-center rounded-full bg-ink px-2 text-2xs font-medium text-ink-fg', className)}
      {...props}
    />
  );
}

export { Badge, Chip, chipVariants };
