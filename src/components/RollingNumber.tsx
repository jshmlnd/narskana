import Counter from './reactbits/Counter';
import { useReducedMotion } from '../app/useReducedMotion';

/**
 * A number that rolls when it changes (React Bits Counter), inside a phrase.
 * Screen readers get the plain sentence; the animated digits are hidden from them.
 */
export function RollingNumber({ value, before = '', after = '' }: { value: number; before?: string; after?: string }) {
  const still = useReducedMotion();
  return (
    <span>
      <span className="sr-only">{`${before}${value}${after}`}</span>
      <span aria-hidden className="inline-flex items-baseline whitespace-pre">
        {before}
        {still ? value : <Counter value={value} fontSize="1em" fontWeight="inherit" textColor="inherit" />}
        {after}
      </span>
    </span>
  );
}
