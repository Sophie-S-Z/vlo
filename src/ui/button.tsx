import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from './cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-(--dur-micro) ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 min-h-11 px-4',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-on-accent hover:shadow-[var(--shadow-hover)]',
        outline: 'border border-rule bg-surface text-text hover:border-muted',
        // Quiet until used, so screen tools step back from the writing and the primary action leads.
        ghost:
          'text-muted hover:bg-surface hover:text-text aria-pressed:text-text data-[state=open]:bg-surface data-[state=open]:text-text',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
);

export function Button({
  className,
  variant,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp className={cn(buttonVariants({ variant }), className)} {...props} />;
}
