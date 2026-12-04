import React from 'react';
import { ApplicationStatus } from '../../types';
import { cn } from '../../lib/cn';
import { STATUS_BADGE, STATUS_DOT, STATUS_LABELS } from '../../lib/statusStyles';

type BadgeVariant = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'outline';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  status?: ApplicationStatus;
  dot?: boolean;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-zinc-100 text-zinc-700',
  brand: 'bg-brand-50 text-brand-700',
  success: 'bg-emerald-50 text-emerald-800',
  warning: 'bg-amber-50 text-amber-800',
  danger: 'bg-rose-50 text-rose-700',
  outline: 'bg-surface text-zinc-700 border border-line',
};

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'neutral',
  status,
  dot = false,
  children,
  ...props
}) => {
  const statusClasses = status ? STATUS_BADGE[status] : variantClasses[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold',
        statusClasses,
        className
      )}
      {...props}
    >
      {(dot || status) && (
        <span
          className={cn(
            'w-1.5 h-1.5 rounded-full',
            status ? STATUS_DOT[status] : 'bg-current opacity-70'
          )}
        />
      )}
      {children ?? (status ? STATUS_LABELS[status] : null)}
    </span>
  );
};
