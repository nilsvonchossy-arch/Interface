import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
import { hideJob, jobsData } from '@/lib/agents';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

const status = z.enum(['saved', 'applied', 'interview', 'offer', 'rejected']);
const bodySchema = z.discriminatedUnion('op', [
  // Treffer aus jobs.db merken (oder gleich als beworben eintragen): legt die Bewerbungsnotiz an
  z.object({ op: z.literal('save'), key: z.string().min(1).max(400), status: z.enum(['saved', 'applied']).default('saved') }),
  // Status einer vorhandenen Bewerbungsnotiz setzen
  z.object({ op: z.literal('status'), path: z.string().min(1).max(400), status }),
  // Treffer ausblenden (nur in Cortex)
  z.object({ op: z.literal('hide'), key: z.string().min(1).max(400) }),
]);

/** POST /api/jobs → Job-Board: merken, Status setzen, ausblenden. Schreibt über writeNote() mit Commit. */
export async function POST(request: NextRequest) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  try {
    const body = bodySchema.parse(await request.json());
    const vault = await getVault();
    if (body.op === 'hide') {
      hideJob(body.key);
      return NextResponse.json({ ok: true, message: 'Ausgeblendet' });
    }
    if (body.op === 'status') {
      if (!vault.jobs().some((j) => j.path === body.path)) {
        return NextResponse.json({ error: 'Bewerbung nicht gefunden', code: 'not_found' }, { status: 404 });
      }
      const res = await vault.setJobStatus(body.path, body.status);
      return NextResponse.json({ ok: true, path: res.path, commit: res.commit });
    }
    const hit = (await jobsData()).jobs.find((j) => j.key === body.key);
    if (!hit) return NextResponse.json({ error: 'Treffer nicht gefunden', code: 'not_found' }, { status: 404 });
    const res = await vault.saveJob({
      role: hit.title,
      company: hit.company || 'Unbekannt',
      url: hit.url,
      ...(hit.location ? { location: hit.location } : {}),
      ...(hit.score !== null ? { score: hit.score } : {}),
      ...(hit.reason ? { reason: hit.reason } : {}),
      skillsMatch: hit.skillsMatch.slice(0, 20),
      skillsMissing: hit.skillsMissing.slice(0, 20),
      workModel: hit.workModel,
      status: body.status,
    });
    return NextResponse.json({ ok: true, path: res.path, created: res.created, commit: res.commit });
  } catch (err) {
    return errorResponse(err);
  }
}
