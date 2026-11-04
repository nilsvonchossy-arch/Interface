import { cookies } from 'next/headers';
import { AppShell } from '@/components/shell/app-shell';
import { COOKIE, DEFAULT_PREFS, parseAccent, parseFlag } from '@/lib/prefs';
import { vaultConfig } from '@/lib/vault';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const prefs = {
    accent: parseAccent(jar.get(COOKIE.accent)?.value),
    dockOpen: parseFlag(jar.get(COOKIE.dock)?.value, DEFAULT_PREFS.dockOpen),
    sidebarCollapsed: parseFlag(jar.get(COOKIE.sidebar)?.value, DEFAULT_PREFS.sidebarCollapsed),
  };
  const cfg = vaultConfig();
  return (
    <AppShell prefs={prefs} vaultName={cfg.vaultName} isDemo={cfg.isDemo}>
      {children}
    </AppShell>
  );
}
