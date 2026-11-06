import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ComingSoon } from '@/components/coming-soon';
import { SCREENS } from '@/components/shell/nav';

// Platzhalter für Screens, die in späteren Phasen echte Daten bekommen.
// Phase 2, 3, 5 und 6 haben eigene Seiten (Projekte, Ziele, Todos, Uni, Kalender, Märkte, Lagebild, Agenten).
const PLACEHOLDERS = SCREENS.filter((s) => s.plan.length > 0 && s.phase > 6);

export function generateStaticParams() {
  return PLACEHOLDERS.map((s) => ({ screen: s.href.slice(1) }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: PageProps<'/[screen]'>): Promise<Metadata> {
  const { screen } = await params;
  return { title: SCREENS.find((s) => s.href === `/${screen}`)?.label };
}

export default async function PlaceholderPage({ params }: PageProps<'/[screen]'>) {
  const { screen } = await params;
  const entry = PLACEHOLDERS.find((s) => s.href === `/${screen}`);
  if (!entry) notFound();
  return <ComingSoon screenId={entry.id} />;
}
