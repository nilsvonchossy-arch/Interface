'use client';

import { Command as Cmdk } from 'cmdk';
import { Search } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

// Bausteine der Befehlspalette (cmdk), im Cortex-Stil.

function Command({ className, ...props }: React.ComponentProps<typeof Cmdk>) {
  return <Cmdk data-slot="command" className={cn('flex w-full flex-col overflow-hidden text-fg', className)} {...props} />;
}

function CommandInput({ className, ...props }: React.ComponentProps<typeof Cmdk.Input>) {
  return (
    <div className="flex items-center gap-3 px-5">
      <Search className="size-4 shrink-0 text-fg-3" aria-hidden />
      <Cmdk.Input
        data-slot="command-input"
        className={cn('h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-fg-3', className)}
        {...props}
      />
    </div>
  );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof Cmdk.List>) {
  return (
    <Cmdk.List
      data-slot="command-list"
      className={cn('max-h-[min(60vh,26rem)] scroll-py-2 overflow-y-auto overscroll-contain px-2 pb-2', className)}
      {...props}
    />
  );
}

function CommandEmpty(props: React.ComponentProps<typeof Cmdk.Empty>) {
  return <Cmdk.Empty data-slot="command-empty" className="py-10 text-center text-ui text-fg-3" {...props} />;
}

function CommandGroup({ className, ...props }: React.ComponentProps<typeof Cmdk.Group>) {
  return (
    <Cmdk.Group
      data-slot="command-group"
      className={cn(
        'py-0.5 [&_[cmdk-group-heading]]:px-3.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-fg-3',
        className,
      )}
      {...props}
    />
  );
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof Cmdk.Item>) {
  return (
    <Cmdk.Item
      data-slot="command-item"
      className={cn(
        'flex h-10 cursor-pointer items-center gap-3 rounded-full px-3.5 text-ui text-fg-2 select-none data-[disabled=true]:cursor-default data-[disabled=true]:opacity-45 data-[selected=true]:bg-ink data-[selected=true]:text-ink-fg dark:data-[selected=true]:bg-primary dark:data-[selected=true]:text-primary-fg data-[selected=true]:[&_.text-fg-3]:text-white/70 data-[selected=true]:[&_kbd]:border-white/25 data-[selected=true]:[&_kbd]:text-white/80 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-3 data-[selected=true]:[&_svg]:text-current',
        className,
      )}
      {...props}
    />
  );
}

function CommandSeparator({ className, ...props }: React.ComponentProps<typeof Cmdk.Separator>) {
  return <Cmdk.Separator className={cn('mx-3 my-1 h-px bg-line', className)} {...props} />;
}

function CommandShortcut({ className, ...props }: React.ComponentProps<'span'>) {
  return <span className={cn('ml-auto flex items-center gap-1 text-2xs text-fg-3', className)} {...props} />;
}

export { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut };
