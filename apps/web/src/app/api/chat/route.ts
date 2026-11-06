import type { ChatEvent } from '@cortex/ai';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
import { getChat } from '@/lib/chat';

export const dynamic = 'force-dynamic';

/** GET /api/chat?id= → Gespräch (ohne id das letzte), Liste der Gespräche, ob ein Schlüssel da ist. */
export async function GET(request: NextRequest) {
  try {
    const chat = await getChat();
    const id = request.nextUrl.searchParams.get('id') ?? undefined;
    const conv = chat.conversation(id);
    return NextResponse.json({
      ready: chat.ready(),
      mode: chat.mode,
      // Den API-Verlauf (messages) braucht der Browser nicht.
      conversation: conv ? { id: conv.id, title: conv.title, turns: conv.turns, proposals: conv.proposalList } : null,
      conversations: chat.list(),
    });
  } catch (err) {
    return errorResponse(err);
  }
}

const bodySchema = z.object({
  conversationId: z.string().max(80).optional(),
  text: z.string().trim().min(1, 'Leere Frage').max(4000, 'Frage zu lang'),
  ui: z.object({
    route: z.string().max(200).regex(/^\//),
    note: z.string().max(400).optional(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    lagebild: z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        story: z.string().min(1).max(80),
      })
      .optional(),
    voice: z.boolean().optional(),
  }),
});

/**
 * POST /api/chat → eine Frage stellen. Antwort als Server-Sent Events (start, text, tool, proposal, ui, done,
 * error). Bricht der Browser ab, wird auch die Anfrage an Claude abgebrochen.
 */
export async function POST(request: NextRequest) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  let input: z.infer<typeof bodySchema>;
  let chat: Awaited<ReturnType<typeof getChat>>;
  try {
    input = bodySchema.parse(await request.json());
    chat = await getChat();
  } catch (err) {
    return errorResponse(err);
  }
  if (!chat.ready()) {
    return NextResponse.json(
      { error: 'Kein Claude-Schlüssel: CORTEX_CLAUDE_KEY in .env eintragen und Cortex neu starten', code: 'no_key' },
      { status: 503 },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const emit = (event: ChatEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          open = false;
        }
      };
      chat
        .send(input, emit, request.signal)
        .catch((err: unknown) => {
          console.error('[cortex] chat', err);
          emit({ type: 'error', message: 'Interner Fehler im Chat' });
        })
        .finally(() => {
          if (!open) return;
          open = false;
          controller.close();
        });
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      'x-accel-buffering': 'no',
    },
  });
}
