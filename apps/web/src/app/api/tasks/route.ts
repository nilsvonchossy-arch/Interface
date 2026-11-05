import { taskUpdateSchema } from '@cortex/vault';
import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

/** GET /api/tasks?status=open|done|all → Aufgaben aus dem ganzen Vault, nach Fälligkeit sortiert. */
export async function GET(request: NextRequest) {
  try {
    const raw = request.nextUrl.searchParams.get('status');
    const status = raw === 'done' || raw === 'all' ? raw : 'open';
    const vault = await getVault();
    return NextResponse.json({ tasks: vault.tasks({ status, limit: 5000 }) });
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * POST /api/tasks → Aufgabe abhaken oder wieder öffnen.
 * Body: { path, line, expected (Zeile wie bekannt), done, statusText? }. Schreibt über writeNote() mit Git-Commit.
 */
export async function POST(request: NextRequest) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  try {
    const body = taskUpdateSchema.parse(await request.json());
    const vault = await getVault();
    const result = await vault.updateTask(body);
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
