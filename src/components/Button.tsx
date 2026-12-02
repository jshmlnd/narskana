import type { ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' };

const styles = {
  primary: 'bg-accent text-white hover:brightness-110',
  ghost: 'bg-raised text-zinc-100 hover:bg-line',
  danger: 'bg-red-600/80 text-white hover:bg-red-600',
};

export function Button({ variant = 'primary', className = '', ...rest }: Props) {
  return (
    <button
      className={`min-h-tap rounded-xl px-4 font-medium transition disabled:opacity-40 ${styles[variant]} ${className}`}
      {...rest}
    />
  );
}
