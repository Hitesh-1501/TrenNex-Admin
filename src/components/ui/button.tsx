import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const styles = cva('button', {
  variants: {
    variant: {
      primary: 'button-primary',
      secondary: 'button-secondary',
      destructive: 'button-destructive',
      ghost: 'button-ghost',
    },
  },
  defaultVariants: { variant: 'primary' },
});

type Props = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof styles> & {
    busy?: boolean;
    busyLabel?: string;
  };

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  {
    variant,
    className,
    type = 'button',
    busy = false,
    busyLabel,
    children,
    disabled,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(styles({ variant }), className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy && <span className="button-spinner" aria-hidden="true" />}
      {busy ? (busyLabel ?? children) : children}
    </button>
  );
});
