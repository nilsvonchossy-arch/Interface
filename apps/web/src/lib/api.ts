import 'server-only';

import { NextResponse } from 'next/server';
import { VaultNotFoundError } from './vault';

export function errorResponse(err: unknown) {
  if (err instanceof VaultNotFoundError) {
    return NextResponse.json({ error: err.message, code: 'vault_not_found' }, { status: 503 });
  }
  console.error('[cortex]', err);
  return NextResponse.json({ error: 'Interner Fehler', code: 'internal' }, { status: 500 });
}
