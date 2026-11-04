import type { Metadata } from 'next';
import { buildHeute } from '@/mocks/heute';
import { HeuteView } from './_heute/heute-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Heute' };

export default function HeutePage() {
  return <HeuteView data={buildHeute()} />;
}
