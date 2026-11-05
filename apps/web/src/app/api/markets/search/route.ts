import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse } from '@/lib/api';
import { getMarkets } from '@/lib/markets';

export const dynamic = 'force-dynamic';

/** GET /api/markets/search?q=Siemens → passende Kürzel (für die Watchlist) */
export async function GET(request: NextRequest) {
  try {
    const q = z.string().trim().min(2).max(60).parse(request.nextUrl.searchParams.get('q'));
    return NextResponse.json({ hits: (await getMarkets().search(q)).slice(0, 8) });
  } catch (err) {
    if (err instanceof Error && err.name === 'MarketError') {
      return NextResponse.json({ error: err.message, code: 'market' }, { status: 502 });
    }
    return errorResponse(err);
  }
}
