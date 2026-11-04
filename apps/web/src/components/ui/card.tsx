import * as React from 'react';
import { cn } from '@/lib/utils';

// Karten nach der Design-Vorlage: flach weiß auf dem Hintergrund, Radius 24, Padding 24, keine Linien.
// Einblenden in zwei Stufen (Vorlage 4.1): erst die leere Fläche (reveal-surface), 120 ms später der
// Inhalt (reveal-in-card). „index“ ist die Lesereihenfolge der Karte auf der Seite.

type CardProps = React.ComponentProps<'section'> & {
  index?: number;
  /** ink: dunkle Akzentkarte (z. B. „Nächster Termin“). banner: Verlauf Lavendel → Rosa (Vorlage A/B). */
  tone?: 'default' | 'ink' | 'banner';
};

function Card({ className, index = 0, tone = 'default', style, ...props }: CardProps) {
  return (
    <section
      data-slot="card"
      className={cn(
        'reveal-surface flex flex-col rounded-card shadow-card',
        tone === 'ink' && 'bg-ink text-ink-fg dark:ring-1 dark:ring-line-strong',
        tone === 'banner' && 'bg-banner text-banner-fg',
        tone === 'default' && 'bg-surface text-fg dark:ring-1 dark:ring-line',
        className,
      )}
      style={{ '--i': index, ...style } as React.CSSProperties}
      {...props}
    />
  );
}

function CardHeader({ className, style, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn('reveal-in-card flex min-h-12 items-center gap-3 px-6 pt-5', className)}
      style={{ '--j': 0, ...style } as React.CSSProperties}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return (
    <h2
      data-slot="card-title"
      className={cn(
        'flex items-center gap-2 text-lg font-semibold tracking-[-0.01em] [&_svg]:size-4 [&_svg]:text-fg-3',
        className,
      )}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return <p data-slot="card-description" className={cn('text-xs text-fg-3', className)} {...props} />;
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-action" className={cn('ml-auto flex items-center gap-1', className)} {...props} />;
}

function CardContent({ className, style, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-content"
      className={cn('reveal-in-card px-6 py-4', className)}
      style={{ '--j': 1, ...style } as React.CSSProperties}
      {...props}
    />
  );
}

function CardFooter({ className, style, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('reveal-in-card mt-auto flex items-center gap-2 px-6 pt-1 pb-5 text-xs text-fg-3', className)}
      style={{ '--j': 2, ...style } as React.CSSProperties}
      {...props}
    />
  );
}

export { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle };
