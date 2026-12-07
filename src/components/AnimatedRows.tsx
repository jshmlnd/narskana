import type { ReactNode } from 'react';
import AnimatedList from './reactbits/AnimatedList';
import { useReducedMotion } from '../app/useReducedMotion';

/** React Bits Animated List set up for page lists: full width, no inner scroll box, rows animate in once. */
export function AnimatedRows<T extends { id: string }>({ items, render }: { items: T[]; render(item: T): ReactNode }) {
  const still = useReducedMotion();
  const byId = new Map(items.map((i) => [i.id, i]));
  return (
    <AnimatedList
      items={items.map((i) => ({ id: i.id, title: i.id }))}
      renderItem={(entry) => render(byId.get(String((entry as { id: string }).id))!)}
      width="100%"
      maxHeight="none"
      showGradients={false}
      animateOnce
      animation={still ? 'none' : undefined}
      enableArrowNavigation={false}
      frame={false}
      gap={12}
      accentColor="#ec4899"
      theme="light"
    />
  );
}
