import { symbolSchema } from '@cortex/markets';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse } from '@/lib/api';
import { getMarkets, loadDashboard } from '@/lib/markets';

export const dynamic = 'force-dynamic';

/** GET /api/markets?symbols=^GDAXI,BTC-EUR → aktuelle Kurse. Ohne symbols: die Watchlist aus dem Dashboard. */
export async function GET(request: NextRequest) {
  try {
    const raw = request.nextUrl.searchParams.get('symbols');
    const symbols = raw ? z.array(symbolSchema).max(30).parse(raw.split(',').filter(Boolean)) : (await loadDashboard()).watchlist;
    const markets = getMarkets();
    return NextResponse.json({ source: markets.name, symbols, quotes: await markets.quote(symbols) });
  } catch (err) {
    if (err instanceof Error && err.name === 'MarketError') {
      return NextResponse.json({ error: err.message, code: 'market' }, { status: 502 });
    }
    return errorResponse(err);
  }
}
