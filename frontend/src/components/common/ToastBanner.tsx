import { Xmark } from 'iconoir-react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  variant: ToastVariant;
}

interface ToastBannerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const ACCENT_MAP: Record<ToastVariant, string> = {
  success: 'border-l-[#16542B]',
  error: 'border-l-[#991B1B]',
  info: 'border-l-[#E5A00D]',
};

const LABEL_MAP: Record<ToastVariant, string> = {
  success: 'text-[#16542B]',
  error: 'text-[#991B1B]',
  info: 'text-[#7A5200]',
};

export function ToastBanner({ toasts, onDismiss }: ToastBannerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto flex items-start justify-between gap-3 rounded-lg border border-hairline border-l-4 ${ACCENT_MAP[toast.variant]} bg-surface p-3.5 shadow-lg`}
        >
          <div className="min-w-0">
            <p className={`text-[13px] font-semibold ${LABEL_MAP[toast.variant]}`}>{toast.title}</p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-ink-secondary">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="rounded p-1 text-ink-secondary transition-colors hover:bg-canvas hover:text-ink-primary"
          >
            <Xmark className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
