import { questionAnswerSchema, todayIn } from '@cortex/vault';
import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, rejectForeignWrite } from '@/lib/api';
import { SCREENS, listQuestions, questionState, tomorrow } from '@/lib/questions';
import { TIME_ZONE, getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

/** GET /api/questions?screen=/uni → offene Nachfragen für einen Tab (ohne screen: alle). */
export async function GET(request: NextRequest) {
  try {
    const raw = request.nextUrl.searchParams.get('screen');
    const screen = SCREENS.find((s) => s === raw);
    return NextResponse.json(await listQuestions(screen));
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * POST /api/questions { id, action, value? } → Nachfrage beantworten.
 * action „later“ stellt bis morgen zurück, „never“ fragt nicht mehr. Alles andere schreibt über writeNote() in den
 * Vault (mit Commit). Die Frage wird auf dem Server neu berechnet; der Browser schickt nur ID, Knopf und Wert.
 */
export async function POST(request: NextRequest) {
  const forbidden = rejectForeignWrite(request);
  if (forbidden) return forbidden;
  try {
    const body = questionAnswerSchema.parse(await request.json());
    const state = questionState();
    if (body.action === 'later') {
      state.snooze(body.id, tomorrow(todayIn(TIME_ZONE)));
      return NextResponse.json({ ok: true, message: 'Ich frage morgen wieder' });
    }
    if (body.action === 'never') {
      state.dismiss(body.id);
      return NextResponse.json({ ok: true, message: 'Ich frage nicht mehr danach' });
    }
    const vault = await getVault();
    const result = await vault.answerQuestion(body);
    return NextResponse.json({ ok: true, message: result.message, commit: result.commit });
  } catch (err) {
    return errorResponse(err);
  }
}
