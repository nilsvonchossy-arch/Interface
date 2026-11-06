import type { Metadata } from 'next';
import { getLagebild, lagebildWithin } from '@/lib/lagebild';
import { LagebildView } from './lagebild-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Lagebild' };

export default async function LagebildPage() {
  const lb = getLagebild();
  // Höchstens 2 s auf GitHub warten; sonst lädt der Browser nach.
  const [day, days] = await Promise.all([lagebildWithin(2000), lb.days().catch(() => [])]);
  return (
    <LagebildView
      initial={day ? { briefing: day.briefing, origin: day.origin, days } : null}
      pagesUrl={lb.pagesUrl}
      repo={lb.repo}
    />
  );
}
