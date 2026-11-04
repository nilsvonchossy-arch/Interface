import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

/**
 * GET /api/notes/Projekte/Cortex.md → Details einer Notiz.
 * Liest nur aus dem Index, nie direkt von der Platte: Pfade außerhalb des Vaults gibt es dort nicht.
 */
export async function GET(_request: Request, ctx: RouteContext<'/api/notes/[...path]'>) {
  try {
    const { path } = await ctx.params;
    const vault = await getVault();
    const note = vault.get(path.join('/'));
    if (!note) return NextResponse.json({ error: 'Notiz nicht gefunden', code: 'not_found' }, { status: 404 });
    return NextResponse.json(note);
  } catch (err) {
    return errorResponse(err);
  }
}
