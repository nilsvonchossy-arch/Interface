import { symbolSchema } from '@cortex/markets';
import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
import { loadDashboard, pinnable } from '@/lib/markets';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

/** GET /api/dashboard → Watchlist und angepinnte Karten (Kurs-Charts mit frischen Daten). */
export async function GET() {
  try {
    return NextResponse.json(await loadDashboard());
  } catch (err) {
    return errorResponse(err);
  }
}

const bodySchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('pin'), visual: z.unknown() }),
  z.object({ op: z.literal('unpin'), id: z.string().regex(/^k-[\w-]{4,40}$/) }),
  z.object({ op: z.literal('watchlist'), symbols: z.array(symbolSchema).max(30) }),
]);

/**
 * POST /api/dashboard → Karte anpinnen oder lösen, Watchlist setzen. Schreibt über writeNote() mit Commit in die
 * Dashboard-Notiz (outputs/cortex/dashboard.md). Nur aus Cortex heraus (gleiche Herkunft, JSON).
 */
export async function POST(request: NextRequest) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  try {
    const body = bodySchema.parse(await request.json());
    const vault = await getVault();
    if (body.op === 'pin') {
      const visual = pinnable(body.visual);
      const card = { id: `k-${randomUUID().slice(0, 12)}`, pinnedAt: new Date().toISOString(), visual };
      const res = await vault.pinCard(card, visual.title);
      return NextResponse.json({ ok: true, id: card.id, commit: res.commit });
    }
    if (body.op === 'unpin') {
      const res = await vault.unpinCard(body.id);
      return NextResponse.json({ ok: true, commit: res.commit });
    }
    const symbols = [...new Set(body.symbols)];
    const res = await vault.setWatchlist(symbols, `Watchlist: ${symbols.join(', ')}`);
    return NextResponse.json({ ok: true, commit: res.commit });
  } catch (err) {
    return errorResponse(err);
  }
}
