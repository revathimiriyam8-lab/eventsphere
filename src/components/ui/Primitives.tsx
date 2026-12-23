import React, { useEffect } from 'react';
import { CheckCircle, Info, WarningCircle, X } from '@phosphor-icons/react';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto es-surface p-3 flex items-start gap-3"
          style={{
            borderColor:
              toast.tone === 'error'
                ? 'var(--border-error)'
                : toast.tone === 'success'
                ? 'var(--border-success)'
                : 'var(--border-secondary)',
          }}
        >
          {toast.tone === 'success' && (
            <CheckCircle size={20} weight="regular" className="shrink-0 mt-0.5 text-[#2d6a4f]" />
          )}
          {toast.tone === 'error' && (
            <WarningCircle size={20} weight="regular" className="shrink-0 mt-0.5 text-[#9b2c38]" />
          )}
          {toast.tone === 'info' && (
            <Info size={20} weight="regular" className="shrink-0 mt-0.5 text-[#572b35]" />
          )}
          <p className="body-6 text-[#252322] flex-1">{toast.message}</p>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="text-[#6b5e52] hover:text-[#252322] p-0.5 rounded"
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
      style={{ backgroundColor: 'rgba(37, 35, 34, 0.42)', backdropFilter: 'blur(4px)' }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
