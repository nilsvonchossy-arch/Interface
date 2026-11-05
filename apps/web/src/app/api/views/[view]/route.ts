import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api';
import { getVault } from '@/lib/vault';

export const dynamic = 'force-dynamic';

/** GET /api/views/projects | courses | goals | graph → fertige Sichten für die Screens. */
export async function GET(_request: Request, { params }: RouteContext<'/api/views/[view]'>) {
  try {
    const { view } = await params;
    const vault = await getVault();
    switch (view) {
      case 'projects':
        return NextResponse.json({ projects: vault.projects() });
      case 'courses':
        return NextResponse.json({ courses: vault.courses() });
      case 'goals':
        return NextResponse.json(vault.goals());
      case 'graph':
        return NextResponse.json(vault.graph());
      default:
        return NextResponse.json({ error: 'Unbekannte Sicht', code: 'not_found' }, { status: 404 });
    }
  } catch (err) {
    return errorResponse(err);
  }
}
