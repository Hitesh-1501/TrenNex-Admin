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
  VariantProps<typeof styles>;

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant, className, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(styles({ variant }), className)}
      {...props}
    />
  );
});
