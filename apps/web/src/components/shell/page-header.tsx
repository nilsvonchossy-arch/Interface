import { cn } from '@/lib/utils';

/** Kopfzeile eines Screens: Titel links, Aktionen rechts. Gleiche Höhe wie Sidebar- und Dock-Kopf. */
export function PageHeader({
  title,
  icon,
  children,
  className,
}: {
  title: React.ReactNode;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex h-12 shrink-0 items-center gap-3 border-b px-4 md:px-6', className)}>
      {icon && <span className="text-fg-3 [&_svg]:size-4">{icon}</span>}
      <h1 className="truncate text-ui font-medium">{title}</h1>
      {children && <div className="ml-auto flex min-w-0 items-center gap-2">{children}</div>}
    </header>
  );
}
