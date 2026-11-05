import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import * as React from 'react';
import { cn } from '@/lib/utils';

// Knöpfe nach der Design-Vorlage: voll gerundet. Primär Ink mit weißer Schrift (~40 px, Icon links),
// sekundär Lavendel mit Lavendel-Ink. Druck-Feedback scale(0.97).
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-medium whitespace-nowrap transition-[background-color,color,scale] duration-150 ease-out outline-none select-none active:scale-97 disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-fg hover:bg-primary/88',
        secondary: 'bg-lavender text-[#3f3480] hover:bg-lavender/85 dark:bg-accent-soft dark:text-accent-fg',
        outline: 'bg-surface text-fg ring-1 ring-line-strong ring-inset hover:bg-surface-2',
        ghost: 'text-fg-2 hover:bg-surface-2 hover:text-fg',
        destructive: 'bg-danger-fg text-white hover:bg-danger-fg/88',
        link: 'h-auto px-0 text-accent-fg underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4',
        sm: 'h-8 px-3 text-ui',
        xs: "h-7 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: 'h-11 px-5',
        icon: 'size-10',
        'icon-sm': 'size-8',
        'icon-xs': "size-7 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
