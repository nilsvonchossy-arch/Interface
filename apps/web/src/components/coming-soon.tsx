import Link from 'next/link';
import { ArrowRight, CircleDashed } from 'lucide-react';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { SCREENS } from '@/components/shell/nav';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';

/** Platzhalter-Seite: zeigt, was der Screen in welcher Phase bekommt. */
export function ComingSoon({ screenId }: { screenId: string }) {
  const screen = SCREENS.find((s) => s.id === screenId)!;
  const Icon = screen.icon;
  return (
    <PageScroll>
      <PageHeader title={screen.label} subtitle={`${screen.description}.`}>
        <Chip tone="accent">Phase {screen.phase}</Chip>
      </PageHeader>
      <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Card index={0}>
          <CardHeader className="gap-4 pt-6">
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-ink"
              aria-hidden
            >
              <Icon className="size-5" />
            </span>
            <h2 className="text-lg font-semibold tracking-[-0.01em]">
              {screen.label} kommt in Phase {screen.phase}
            </h2>
          </CardHeader>
          <CardContent className="pb-6">
            <ul className="space-y-2">
              {screen.plan.map((item) => (
                <li key={item} className="flex items-start gap-3 rounded-tile bg-surface-2 px-4 py-3 text-sm text-fg-2">
                  <CircleDashed className="mt-0.5 size-4 shrink-0 text-fg-3" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card index={1} className="justify-between">
          <CardContent className="space-y-2 pt-6">
            <p className="text-sm font-semibold">Bis dahin</p>
            <p className="text-sm text-fg-3">Alle Notizen, Aufgaben und Links aus dem Vault stehen schon im Brain.</p>
          </CardContent>
          <CardContent className="pb-6" style={{ '--j': 2 } as React.CSSProperties}>
            <Link
              href="/brain"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-fg transition-[scale] duration-150 active:scale-97"
            >
              Zum Brain <ArrowRight className="size-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </PageScroll>
  );
}
