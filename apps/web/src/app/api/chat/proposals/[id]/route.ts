import { ProposalError } from '@cortex/ai';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
import { getChat } from '@/lib/chat';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({ action: z.enum(['confirm', 'reject']) });

/**
 * POST /api/chat/proposals/<id> { action: confirm | reject } → Vorschlag der KI ausführen oder verwerfen.
 * Nur der Klick im Chat ruft das auf; die KI selbst hat kein Werkzeug dafür.
 */
export async function POST(request: NextRequest, ctx: RouteContext<'/api/chat/proposals/[id]'>) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  try {
    const { id } = await ctx.params;
    const { action } = bodySchema.parse(await request.json());
    const chat = await getChat();
    const proposal = action === 'confirm' ? await chat.confirm(id) : chat.reject(id);
    return NextResponse.json({ proposal }, { status: proposal.status === 'failed' ? 409 : 200 });
  } catch (err) {
    if (err instanceof ProposalError) {
      return NextResponse.json({ error: err.message, code: 'proposal' }, { status: err.status });
    }
    return errorResponse(err);
  }
}
