import { cookies } from 'next/headers';
import { AppShell } from '@/components/shell/app-shell';
import { COOKIE, DEFAULT_PREFS, parseFlag } from '@/lib/prefs';
import { vaultConfig } from '@/lib/vault';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const prefs = { dockOpen: parseFlag(jar.get(COOKIE.dock)?.value, DEFAULT_PREFS.dockOpen) };
  return (
    <AppShell prefs={prefs} vaultName={vaultConfig().vaultName}>
      {children}
    </AppShell>
  );
}
