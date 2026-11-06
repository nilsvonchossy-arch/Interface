import { agentById } from '@cortex/agents';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
import { runAgent } from '@/lib/agents';
import { GitHubError } from '@/lib/github';

export const dynamic = 'force-dynamic';

/** POST /api/agents/run { id } → Agent per workflow_dispatch starten. Nur auf Klick, nur aus Cortex heraus. */
export async function POST(request: NextRequest) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  try {
    const { id } = z.object({ id: z.string().max(40) }).parse(await request.json());
    const agent = agentById(id);
    if (!agent) return NextResponse.json({ error: 'Unbekannter Agent', code: 'not_found' }, { status: 404 });
    return NextResponse.json({ ok: true, message: await runAgent(agent.id) });
  } catch (err) {
    if (err instanceof GitHubError) return NextResponse.json({ error: err.message, code: 'github' }, { status: 502 });
    return errorResponse(err);
  }
}
