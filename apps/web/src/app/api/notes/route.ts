import { NextResponse, type NextRequest } from 'next/server';
import { getVault } from '@/lib/vault';
import { errorResponse } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** GET /api/notes → alle Notizen; GET /api/notes?q=… → Volltextsuche. */
export async function GET(request: NextRequest) {
  try {
    const vault = await getVault();
    const q = request.nextUrl.searchParams.get('q')?.trim();
    if (q) {
      const limit = Math.min(Number(request.nextUrl.searchParams.get('limit')) || 50, 200);
      return NextResponse.json({ hits: vault.search(q.slice(0, 200), limit) });
    }
    return NextResponse.json({ notes: vault.list(), stats: vault.stats() });
  } catch (err) {
    return errorResponse(err);
  }
}
