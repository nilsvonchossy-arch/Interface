import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
import { GitHubError, dispatchWorkflow } from '@/lib/github';
import { LAGEBILD_WORKFLOW, getLagebild } from '@/lib/lagebild';

export const dynamic = 'force-dynamic';

/**
 * POST /api/lagebild/run → neues Tages-Update anstoßen (workflow_dispatch im Lagebild-Repo). Nur auf Klick des
 * Nutzers, nur aus Cortex heraus. Der Lauf dauert je nach Länge eine bis drei Stunden (Stimme auf der CPU).
 */
export async function POST(request: NextRequest) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  try {
    const lb = getLagebild();
    await dispatchWorkflow(lb.repo, LAGEBILD_WORKFLOW, { mode: 'update', force: 'true' });
    return NextResponse.json({ ok: true, message: 'Gestartet. Die Folge ist in etwa ein bis drei Stunden fertig.' });
  } catch (err) {
    if (err instanceof GitHubError) return NextResponse.json({ error: err.message, code: 'github' }, { status: 502 });
    return errorResponse(err);
  }
}
