import { redirect } from 'next/navigation';

// Bis der Heute-Screen da ist (Phase 1), startet Cortex im Brain.
export default function Home() {
  redirect('/brain');
}
