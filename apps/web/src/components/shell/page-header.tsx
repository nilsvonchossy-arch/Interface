import { Reveal, RevealWords } from '@/components/ui/reveal';
import { cn } from '@/lib/utils';

/**
 * Seitenkopf nach der Design-Vorlage: großer Titel (40 px, 600, -0,025em), der Wort für Wort scharf wird,
 * darunter ein gedämpfter Untertitel, rechts die Kopf-Aktionen (Pill-Tabs, Knöpfe).
 */
export function PageHeader({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-6', className)}>
      <div className="min-w-0">
        <RevealWords text={title} className="text-title font-semibold" />
        {subtitle && (
          <Reveal index={2} className="mt-1.5 text-sm text-fg-3">
            {subtitle}
          </Reveal>
        )}
      </div>
      {children && (
        <Reveal index={3} className="flex min-w-0 items-center gap-2">
          {children}
        </Reveal>
      )}
    </header>
  );
}

/** Rahmen einer scrollenden Seite: Abstände wie in der Vorlage, unten Platz für die Handy-Leiste. */
export function PageScroll({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="@container h-full overflow-y-auto">
      <div className={cn('mx-auto w-full max-w-[72rem] px-4 pt-6 pb-28 md:px-6 md:pb-8 lg:pr-2', className)}>{children}</div>
    </div>
  );
}
