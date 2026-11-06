import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse } from '@/lib/api';
import { agentStatuses, jobBoard, syncReports } from '@/lib/agents';

export const dynamic = 'force-dynamic';

/**
 * GET /api/agents?min=7 → Status je Agent und Job-Board. Schreibt dabei fehlende Berichte nach
 * outputs/agenten/<agent>/ (eine Notiz pro Lauf, mit Commit; Entscheidung 6.11.).
 */
export async function GET(request: NextRequest) {
  try {
    const min = Math.max(0, Math.min(10, Number(request.nextUrl.searchParams.get('min') ?? 7) || 7));
    const written = await syncReports().catch(() => []);
    const [agents, board] = await Promise.all([agentStatuses(), jobBoard(min)]);
    return NextResponse.json({ agents, board, written });
  } catch (err) {
    return errorResponse(err);
  }
}
