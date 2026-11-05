import { Check, LoaderCircle, Minus } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

// Abhaken: runder Kreis wie bei „Top 3“. Erledigt = Ink-Fläche mit Haken, in Arbeit = halbe Füllung.
// Druck-Feedback scale(0.97), Farbe wechselt in 150 ms. Keine Animation beim Erscheinen (Listen-Einträge).
function CheckButton({
  checked,
  partial = false,
  pending = false,
  label,
  className,
  ...props
}: Omit<React.ComponentProps<'button'>, 'role' | 'aria-checked'> & {
  checked: boolean;
  /** z. B. „in Arbeit“ */
  partial?: boolean;
  pending?: boolean;
  /** Vorgelesener Name, z. B. „Quiz 1 bearbeiten erledigt“ */
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked ? true : partial ? 'mixed' : false}
      aria-label={label}
      aria-busy={pending || undefined}
      disabled={pending || props.disabled}
      className={cn(
        'relative flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ring-line-strong transition-[background-color,color,scale] duration-150 ring-inset active:scale-97 disabled:cursor-wait',
        'hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent-fg focus-visible:outline-none',
        checked && 'bg-ink text-ink-fg ring-0 hover:bg-ink/90 dark:bg-primary dark:text-primary-fg',
        partial && !checked && 'bg-lavender-soft text-ink ring-0',
        className,
      )}
      {...props}
    >
      {pending ? (
        <LoaderCircle className="size-3.5 animate-spin text-fg-3" aria-hidden />
      ) : checked ? (
        <Check className="size-3.5" strokeWidth={3} aria-hidden />
      ) : partial ? (
        <Minus className="size-3.5" strokeWidth={3} aria-hidden />
      ) : null}
    </button>
  );
}

export { CheckButton };
