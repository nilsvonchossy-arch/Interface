import 'server-only';

import { WriteError } from '@cortex/vault';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { VaultNotFoundError } from './vault';

const WRITE_STATUS: Record<WriteError['code'], number> = {
  invalid_path: 400,
  invalid_content: 422,
  not_found: 404,
  conflict: 409,
  history: 500,
  io: 500,
};

export function errorResponse(err: unknown) {
  if (err instanceof VaultNotFoundError) {
    return NextResponse.json({ error: err.message, code: 'vault_not_found' }, { status: 503 });
  }
  if (err instanceof WriteError) {
    if (WRITE_STATUS[err.code] >= 500) console.error('[cortex]', err);
    return NextResponse.json({ error: err.message, code: err.code }, { status: WRITE_STATUS[err.code] });
  }
  if (err instanceof z.ZodError) {
    return NextResponse.json({ error: err.issues[0]?.message ?? 'Ungültige Anfrage', code: 'invalid' }, { status: 400 });
  }
  console.error('[cortex]', err);
  return NextResponse.json({ error: 'Interner Fehler', code: 'internal' }, { status: 500 });
}

/**
 * Schreibende Anfragen nur von Cortex selbst: JSON und gleiche Herkunft.
 * Sonst könnte jede geöffnete Webseite per Formular an localhost schreiben.
 */
export function rejectForeignWrite(request: NextRequest): NextResponse | null {
  const type = request.headers.get('content-type') ?? '';
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  const sameOrigin = origin !== null && host !== null && new URL(origin).host === host;
  if (!type.includes('application/json') || !sameOrigin) {
    return NextResponse.json({ error: 'Nur aus Cortex heraus erlaubt', code: 'forbidden' }, { status: 403 });
  }
  return null;
}
