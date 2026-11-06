import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse } from '@/lib/api';
import { workflowRuns } from '@/lib/github';
import { LAGEBILD_WORKFLOW, getLagebild } from '@/lib/lagebild';

export const dynamic = 'force-dynamic';

/** GET /api/lagebild?date=JJJJ-MM-TT → Folge (ohne Datum die neueste), verfügbare Tage, letzter Lauf. */
export async function GET(request: NextRequest) {
  try {
    const date = z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .parse(request.nextUrl.searchParams.get('date') ?? undefined);
    const lb = getLagebild();
    const [days, day, runs] = await Promise.all([
      lb.days(),
      lb.day(date),
      process.env.CORTEX_LAGEBILD === 'mock' ? Promise.resolve([]) : workflowRuns(lb.repo, LAGEBILD_WORKFLOW).catch(() => []),
    ]);
    return NextResponse.json({
      pagesUrl: lb.pagesUrl,
      repo: lb.repo,
      days,
      ...(day ?? { briefing: null, origin: null }),
      lastRun: runs[0] ?? null,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'LagebildError') {
      return NextResponse.json({ error: err.message, code: 'lagebild' }, { status: 502 });
    }
    return errorResponse(err);
  }
}
