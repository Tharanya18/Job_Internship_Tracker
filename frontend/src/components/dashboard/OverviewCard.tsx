import React from 'react';
import { LucideIcon } from 'lucide-react';

interface OverviewCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  badgeText?: string;
  icon: LucideIcon;
  variant?: 'neutral' | 'blue' | 'indigo' | 'amber' | 'emerald' | 'purple';
}

const variantStyles = {
  neutral: {
    iconBg: 'bg-surface-container-low',
    iconColor: 'text-muted',
    badgeBg: 'bg-surface-container-low',
    badgeText: 'text-muted',
  },
  blue: {
    iconBg: 'bg-brand-50',
    iconColor: 'text-brand-600',
    badgeBg: 'bg-brand-50',
    badgeText: 'text-brand-600',
  },
  indigo: {
    iconBg: 'bg-brand-50',
    iconColor: 'text-brand-600',
    badgeBg: 'bg-brand-50',
    badgeText: 'text-brand-600',
  },
  amber: {
    iconBg: 'bg-tertiary-fixed',
    iconColor: 'text-status-interview',
    badgeBg: 'bg-tertiary-fixed',
    badgeText: 'text-status-interview',
  },
  emerald: {
    iconBg: 'bg-emerald-50',
    iconColor: 'text-status-offer',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-status-offer',
  },
  purple: {
    iconBg: 'bg-violet-50',
    iconColor: 'text-status-assessment',
    badgeBg: 'bg-violet-50',
    badgeText: 'text-status-assessment',
  },
};

export const OverviewCard: React.FC<OverviewCardProps> = ({
  title,
  value,
  subtitle,
  badgeText,
  icon: Icon,
  variant = 'neutral',
}) => {
  const styles = variantStyles[variant];

  return (
    <div className="bg-surface rounded-xl border border-line shadow-card p-5 flex flex-col justify-between hover:border-zinc-300 transition-colors">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted">{title}</span>
        <span
          className={`w-8 h-8 rounded-lg ${styles.iconBg} ${styles.iconColor} flex items-center justify-center shrink-0`}
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>

      <div className="mt-3 flex items-baseline gap-2.5">
        <span className="text-display text-ink tabular-nums">{value}</span>
        {badgeText && (
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles.badgeBg} ${styles.badgeText}`}
          >
            {badgeText}
          </span>
        )}
      </div>

      {subtitle && <p className="mt-2 text-xs text-muted">{subtitle}</p>}
    </div>
  );
};
