import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse } from '@/lib/api';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum im Format JJJJ-MM-TT');
const querySchema = z
  .object({ from: day, to: day })
  .refine((q) => q.from < q.to, 'from muss vor to liegen')
  .refine((q) => (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 <= 100, 'Höchstens 100 Tage');

/** GET /api/calendar?from=JJJJ-MM-TT&to=JJJJ-MM-TT → Termine (Kalender des Vaults) und Fristen; to ist exklusiv. */
export async function GET(request: NextRequest) {
  try {
    const q = querySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    const vault = await getVault();
    return NextResponse.json(await vault.calendar(q));
  } catch (err) {
    return errorResponse(err);
  }
}
