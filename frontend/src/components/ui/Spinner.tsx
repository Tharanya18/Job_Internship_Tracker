import React from 'react';
import { cn } from '../../lib/cn';

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const sizeClasses = {
  sm: 'w-4 h-4 border-2',
  md: 'w-6 h-6 border-2',
  lg: 'w-10 h-10 border-4',
};

export const Spinner: React.FC<SpinnerProps> = ({
  size = 'md',
  label = 'Loading',
  className,
  ...props
}) => {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn(
        'rounded-full border-brand-600 border-t-transparent animate-spin',
        sizeClasses[size],
        className
      )}
      {...props}
    />
  );
};

export const PageSpinner: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex items-center justify-center min-h-[320px]">
    <div className="flex flex-col items-center gap-3">
      <Spinner size="lg" />
      <p className="text-sm font-medium text-muted">{label}</p>
    </div>
  </div>
);
