import Link from 'next/link';
import { ArrowRight, CircleDashed } from 'lucide-react';
import { Chip } from '@/components/ui/chip';
import { PageHeader } from '@/components/shell/page-header';
import { SCREENS } from '@/components/shell/nav';

/** Platzhalter-Seite: zeigt, was der Screen in welcher Phase bekommt. */
export function ComingSoon({ screenId }: { screenId: string }) {
  const screen = SCREENS.find((s) => s.id === screenId)!;
  const Icon = screen.icon;
  return (
    <>
      <PageHeader title={screen.label} icon={<Icon />}>
        <Chip tone="accent">Phase {screen.phase}</Chip>
      </PageHeader>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-xl flex-col items-start gap-6 px-6 py-14 md:py-20">
          <div className="flex size-12 items-center justify-center rounded-xl border bg-surface">
            <Icon className="size-6 text-accent-fg" aria-hidden />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {screen.label} kommt in Phase {screen.phase}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-fg-2">{screen.description}.</p>
          </div>
          <ul className="w-full space-y-2">
            {screen.plan.map((item) => (
              <li key={item} className="flex items-start gap-3 rounded-lg border bg-surface px-4 py-3 text-ui text-fg-2">
                <CircleDashed className="mt-0.5 size-4 shrink-0 text-fg-3" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
          <Link href="/brain" className="flex items-center gap-1.5 text-ui text-accent-fg hover:underline">
            Bis dahin: alle Notizen im Brain <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </>
  );
}
