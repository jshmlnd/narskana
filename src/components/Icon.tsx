import { HugeiconsIcon } from '@hugeicons/react';
import type { ComponentProps } from 'react';

type IconProps = { icon: ComponentProps<typeof HugeiconsIcon>['icon']; size?: number; className?: string; label?: string };

/** One icon system (Hugeicons, 1.75 stroke). Decorative unless a label is given. */
export function Icon({ icon, size = 20, className = '', label }: IconProps) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={1.75}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  );
}
