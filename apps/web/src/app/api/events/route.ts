import type { VaultEvent } from '@cortex/vault';
import { errorResponse } from '@/lib/api';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/events → Server-Sent Events mit jeder Änderung im Vault.
 * Ereignisse: ready (Statistik), upsert, remove, rescan, error. Alle 20 s ein Kommentar als Lebenszeichen.
 */
export async function GET(request: Request) {
  let vault;
  try {
    vault = await getVault();
  } catch (err) {
    return errorResponse(err);
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const write = (chunk: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const send = (event: string, data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

      // retry: Browser verbindet sich nach 2 s neu, falls der Server weg war.
      write('retry: 2000\n\n');
      send('ready', vault.stats());
      const unsubscribe = vault.subscribe((event: VaultEvent) => send(event.kind, event));
      const ping = setInterval(() => write(': ping\n\n'), 20_000);

      cleanup = () => {
        if (!open) return;
        open = false;
        clearInterval(ping);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // schon geschlossen
        }
      };
      request.signal.addEventListener('abort', () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      // no-transform verhindert, dass Kompression den Strom puffert.
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
