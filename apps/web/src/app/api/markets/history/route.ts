import { marketChart } from '@cortex/ai';
import { rangeSchema, symbolSchema } from '@cortex/markets';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse } from '@/lib/api';
import { getMarkets } from '@/lib/markets';

export const dynamic = 'force-dynamic';

const query = z.object({
  symbol: symbolSchema,
  range: rangeSchema.default('6mo'),
  kind: z.enum(['area', 'line', 'candle']).optional(),
});

/** GET /api/markets/history?symbol=^GDAXI&range=6mo → fertiger Chart (Bühnen-Format) mit Kennzahlen. */
export async function GET(request: NextRequest) {
  try {
    const q = query.parse(Object.fromEntries(request.nextUrl.searchParams));
    const { spec: chart, summary } = await marketChart(getMarkets(), q);
    return NextResponse.json({ chart, summary });
  } catch (err) {
    if (err instanceof Error && (err.name === 'MarketError' || /keine Kurse/.test(err.message))) {
      return NextResponse.json({ error: err.message, code: 'market' }, { status: 502 });
    }
    return errorResponse(err);
  }
}
