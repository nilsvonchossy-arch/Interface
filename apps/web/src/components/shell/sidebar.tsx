'use client';

import { motion } from 'motion/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Moon, Palette, PanelLeftClose, PanelLeftOpen, Search, Sparkles, Sun } from 'lucide-react';
import { Kbd } from '@/components/ui/kbd';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { spring } from '@/design/motion';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';
import { useVaultConnection } from '@/lib/vault-events';
import { screenForPath, SCREENS } from './nav';
import { useOpenDock } from './use-open-dock';

export function Sidebar({ vaultName, isDemo }: { vaultName: string; isDemo: boolean }) {
  const pathname = usePathname();
  const collapsed = useUi((s) => s.sidebarCollapsed);
  const toggleSidebar = useUi((s) => s.toggleSidebar);
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const openDock = useOpenDock();
  const active = screenForPath(pathname);
  const { connection } = useVaultConnection();
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <motion.aside
      aria-label="Hauptnavigation"
      initial={false}
      animate={{ width: collapsed ? 56 : 240 }}
      transition={spring.gentle}
      className="hidden h-full shrink-0 flex-col overflow-hidden border-r bg-bg-sidebar md:flex"
    >
      <div className="flex h-12 items-center gap-2 px-3">
        <Link href="/" className="flex min-w-0 items-center gap-2 rounded-md px-1 py-1" aria-label="Cortex – Heute">
          <Logo />
          {!collapsed && <span className="truncate text-sm font-semibold tracking-tight">Cortex</span>}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            className="ml-auto rounded-md p-1.5 text-fg-3 hover:bg-surface-2 hover:text-fg"
            aria-label="Sidebar einklappen"
            title="Sidebar einklappen ( [ )"
          >
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>

      <div className="px-2 pb-2">
        <NavButton collapsed={collapsed} label="Suchen und Befehle" onClick={() => setPaletteOpen(true)} shortcut={['mod', 'K']}>
          <Search />
        </NavButton>
        <NavButton collapsed={collapsed} label="KI fragen" onClick={openDock} shortcut={['mod', 'J']}>
          <Sparkles />
        </NavButton>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-2">
        {SCREENS.map((screen) => {
          const Icon = screen.icon;
          const isActive = active?.id === screen.id;
          const link = (
            <Link
              key={screen.id}
              href={screen.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-ui transition-colors',
                isActive ? 'bg-surface-2 font-medium text-fg' : 'text-fg-2 hover:bg-surface-2/60 hover:text-fg',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="nav-active"
                  transition={spring.snappy}
                  className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-primary"
                />
              )}
              <Icon className={cn('size-4 shrink-0', isActive ? 'text-accent-fg' : 'text-fg-3 group-hover:text-fg-2')} />
              {!collapsed && <span className="truncate">{screen.label}</span>}
              {!collapsed && (
                <span className="ml-auto hidden text-2xs text-fg-3 group-hover:inline" aria-hidden>
                  G {screen.key.toUpperCase()}
                </span>
              )}
            </Link>
          );
          return collapsed ? (
            <Tooltip key={screen.id}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{screen.label}</TooltipContent>
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>

      <div className="flex flex-col gap-1 border-t p-2">
        <Link
          href="/design"
          className={cn(
            'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-ui text-fg-2 hover:bg-surface-2/60 hover:text-fg',
            pathname === '/design' && 'bg-surface-2 text-fg',
          )}
          title="Styleguide"
        >
          <Palette className="size-4 shrink-0 text-fg-3" />
          {!collapsed && 'Styleguide'}
        </Link>
        <div className={cn('flex items-center gap-2 px-2.5 py-1.5', collapsed && 'flex-col px-0')}>
          <span
            className="flex min-w-0 items-center gap-2 text-xs text-fg-3"
            data-testid="live-status"
            data-state={connection}
            title={
              connection === 'live'
                ? 'Live mit dem Vault verbunden'
                : connection === 'connecting'
                  ? 'Verbinde …'
                  : 'Keine Verbindung'
            }
          >
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                connection === 'live' && 'cortex-pulse bg-success',
                connection === 'connecting' && 'bg-warning',
                connection === 'offline' && 'bg-danger',
              )}
            />
            {!collapsed && <span className="truncate">{vaultName}</span>}
            {!collapsed && isDemo && <span className="rounded bg-warning/12 px-1 text-2xs text-warning">Demo</span>}
          </span>
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'light' ? 'dark' : 'light')}
            className={cn('rounded-md p-1.5 text-fg-3 hover:bg-surface-2 hover:text-fg', !collapsed && 'ml-auto')}
            aria-label="Hell oder dunkel umschalten"
            title="Hell/Dunkel"
          >
            <Sun className="size-4 light:hidden" />
            <Moon className="hidden size-4 light:block" />
          </button>
          {collapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              className="rounded-md p-1.5 text-fg-3 hover:bg-surface-2 hover:text-fg"
              aria-label="Sidebar ausklappen"
              title="Sidebar ausklappen ( [ )"
            >
              <PanelLeftOpen className="size-4" />
            </button>
          )}
        </div>
      </div>
    </motion.aside>
  );
}

function NavButton(props: {
  collapsed: boolean;
  label: string;
  onClick: () => void;
  shortcut: string[];
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-label={props.collapsed ? props.label : undefined}
      title={props.collapsed ? props.label : undefined}
      className="group flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-ui text-fg-2 hover:bg-surface-2/60 hover:text-fg [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-3"
    >
      {props.children}
      {!props.collapsed && <span className="truncate">{props.label}</span>}
      {!props.collapsed && (
        <span aria-hidden className="ml-auto">
          <Kbd keys={props.shortcut} />
        </span>
      )}
    </button>
  );
}

/** Wortmarke: zwei Halbkreise wie zwei Hirnhälften, verbunden durch einen Punkt. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-6 shrink-0', className)} aria-hidden>
      <rect width="24" height="24" rx="7" fill="var(--primary)" />
      <path d="M11 6.5a5.5 5.5 0 0 0 0 11" fill="none" stroke="var(--primary-fg)" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M13 6.5a5.5 5.5 0 0 1 0 11"
        fill="none"
        stroke="var(--primary-fg)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="12" cy="12" r="1.6" fill="var(--primary-fg)" />
    </svg>
  );
}
