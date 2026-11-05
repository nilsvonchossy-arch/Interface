import { frontmatterUpdateSchema } from '@cortex/vault';
import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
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

/**
 * PATCH /api/notes/<pfad> → einzelne Frontmatter-Felder setzen. Body: { set: { typ: "kurs" }, expected? }.
 * Schreibt über writeNote() mit Git-Commit; nur aus Cortex heraus (gleiche Herkunft, JSON).
 */
export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/notes/[...path]'>) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  try {
    const { path } = await ctx.params;
    const body = (await request.json()) as Record<string, unknown>;
    const update = frontmatterUpdateSchema.parse({ ...body, path: path.join('/') });
    const vault = await getVault();
    const result = await vault.updateFrontmatter(update);
    return NextResponse.json({ ...result, note: vault.get(result.path) });
  } catch (err) {
    return errorResponse(err);
  }
}
