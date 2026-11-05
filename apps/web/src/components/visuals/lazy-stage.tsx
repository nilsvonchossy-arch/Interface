'use client';

// Bühne erst laden, wenn die KI die erste Karte zeigt (Charts sind nicht im Start-Bundle).
// „main“: über dem Inhalt (ab 1024 px). „sheet“: im KI-Blatt auf dem Handy, damit sie im Dialog liegt und
// bedienbar bleibt (der Dialog sperrt alles außerhalb).

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useStage } from '@/lib/stage-store';

const Stage = dynamic(() => import('./stage').then((m) => m.Stage), { ssr: false });

export function LazyStage({ variant }: { variant: 'main' | 'sheet' }) {
  const has = useStage((s) => s.items.length > 0);
  const [needed, setNeeded] = useState(false);
  if (has && !needed) setNeeded(true);
  return needed ? <Stage variant={variant} /> : null;
}
