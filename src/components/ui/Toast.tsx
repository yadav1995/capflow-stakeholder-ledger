import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useDemoStore } from '../../context/DemoStoreContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useDemoStore();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'error'
              ? AlertCircle
              : toast.variant === 'warning'
                ? AlertTriangle
                : Info;

        const iconColor =
          toast.variant === 'success'
            ? 'text-emerald-600'
            : toast.variant === 'error'
              ? 'text-red-600'
              : toast.variant === 'warning'
                ? 'text-amber-600'
                : 'text-sky-600';

        const borderColor =
          toast.variant === 'success'
            ? 'border-emerald-200'
            : toast.variant === 'error'
              ? 'border-red-200'
              : toast.variant === 'warning'
                ? 'border-amber-200'
                : 'border-sky-200';

        return (
          <div
            key={toast.id}
            className={clsx(
              'pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white p-3.5 shadow-lg',
              borderColor
            )}
          >
            <Icon className={clsx('mt-0.5 h-4 w-4 shrink-0', iconColor)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
