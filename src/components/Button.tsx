import type { ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' };

// Primary is inked over with pink highlighter; text stays toner-dark (white on #ec4899 fails contrast).
const styles = {
  primary: 'border-2 border-ink bg-accent text-ink hover:bg-[#f472b6] active:translate-y-px',
  ghost: 'border-2 border-ink bg-surface text-ink hover:bg-raised',
  danger: 'border-2 border-pen bg-surface text-pen hover:bg-pen hover:text-surface',
};

/** Button look for links that act as buttons (a link must not wrap a button). */
export const buttonClass = (variant: keyof typeof styles = 'primary', className = '') =>
  `inline-flex min-h-tap items-center justify-center gap-2 rounded-sheet px-4 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`;

export function Button({ variant = 'primary', className = '', ...rest }: Props) {
  return <button className={buttonClass(variant, className)} {...rest} />;
}
