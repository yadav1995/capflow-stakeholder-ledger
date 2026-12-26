import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { clsx } from 'clsx';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

interface AlertBannerProps {
  variant: AlertVariant;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant,
  title,
  children,
  action,
  className,
}) => {
  const styles: Record<AlertVariant, { wrap: string; icon: string; title: string; body: string }> = {
    info: {
      wrap: 'border-sky-200 bg-sky-50/70',
      icon: 'text-sky-600',
      title: 'text-sky-900',
      body: 'text-sky-800',
    },
    success: {
      wrap: 'border-emerald-200 bg-emerald-50/70',
      icon: 'text-emerald-600',
      title: 'text-emerald-900',
      body: 'text-emerald-800',
    },
    warning: {
      wrap: 'border-amber-200 bg-amber-50/80',
      icon: 'text-amber-600',
      title: 'text-amber-900',
      body: 'text-amber-800',
    },
    error: {
      wrap: 'border-red-200 bg-red-50/80',
      icon: 'text-red-600',
      title: 'text-red-900',
      body: 'text-red-800',
    },
  };

  const Icon =
    variant === 'success'
      ? CheckCircle2
      : variant === 'warning'
        ? AlertTriangle
        : variant === 'error'
          ? AlertCircle
          : Info;

  const s = styles[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={clsx(
        'flex flex-col gap-3 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between',
        s.wrap,
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={clsx('mt-0.5 h-4 w-4 shrink-0', s.icon)} />
        <div className="min-w-0">
          {title && <p className={clsx('font-semibold', s.title)}>{title}</p>}
          <div className={clsx(title ? 'mt-0.5' : '', s.body)}>{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};
