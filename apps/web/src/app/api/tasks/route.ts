import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse } from '@/lib/api';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

/** GET /api/tasks?status=open|done|all → Aufgaben aus dem ganzen Vault, nach Fälligkeit sortiert. */
export async function GET(request: NextRequest) {
  try {
    const raw = request.nextUrl.searchParams.get('status');
    const status = raw === 'done' || raw === 'all' ? raw : 'open';
    const vault = await getVault();
    return NextResponse.json({ tasks: vault.tasks({ status }) });
  } catch (err) {
    return errorResponse(err);
  }
}
