import React from 'react';
import { clsx } from 'clsx';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export const Card: React.FC<CardProps> = ({ children, className }) => (
  <div
    className={clsx(
      'rounded-xl border border-slate-200/80 bg-white shadow-card',
      className
    )}
  >
    {children}
  </div>
);

interface SummaryCardProps {
  label: string;
  value: React.ReactNode;
  sublabel?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'warning' | 'success' | 'error';
  badge?: React.ReactNode;
  className?: string;
}

export const SummaryCard: React.FC<SummaryCardProps> = ({
  label,
  value,
  sublabel,
  icon,
  tone = 'default',
  badge,
  className,
}) => {
  const borderClass =
    tone === 'warning'
      ? 'border-amber-200 bg-amber-50/40'
      : tone === 'error'
        ? 'border-red-200 bg-red-50/40'
        : tone === 'success'
          ? 'border-emerald-200/80 bg-white'
          : 'border-slate-200/80 bg-white';

  return (
    <div
      className={clsx(
        'flex flex-col justify-between rounded-xl border p-4 shadow-card transition-colors',
        borderClass,
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {label}
        </span>
        {icon && <span className="text-slate-400">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <div className="text-xl font-semibold tracking-tight text-slate-900 tabular-nums lg:text-2xl">
          {value}
        </div>
        {badge}
      </div>
      {sublabel && <div className="mt-1.5 text-xs text-slate-500 tabular-nums">{sublabel}</div>}
    </div>
  );
};
