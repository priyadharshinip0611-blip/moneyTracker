import { AVATAR_COLORS } from '../../lib/constants';
import { getInitials } from '../../lib/formatters';
import type { AvatarColor } from '../../types/finance';

interface AvatarBadgeProps {
  name: string;
  color?: AvatarColor;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
}

export function AvatarBadge({ name, color = 'emerald', size = 'md', online }: AvatarBadgeProps) {
  const palette = AVATAR_COLORS[color] ?? AVATAR_COLORS.emerald;
  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 text-[10px]'
      : size === 'sm'
        ? 'h-8 w-8 text-xs'
        : size === 'lg'
          ? 'h-12 w-12 text-base'
          : 'h-9 w-9 text-sm';

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${sizeClass} ${palette.bg} flex items-center justify-center rounded-full font-semibold text-white shadow-sm ring-2 ring-white dark:ring-slate-900`}
        title={name}
      >
        {getInitials(name)}
      </div>
      {online && (
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white dark:ring-slate-900" />
      )}
    </div>
  );
}
