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
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col bg-white border border-[#e3d3bd] rounded-2xl overflow-hidden`}
      >
        <div className="p-6 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="heading-6 text-[#252322]">{title}</h2>
            {subtitle && <p className="caption-2 text-[#6b5e52] mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost min-h-[36px] p-2"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>
        <div className="es-divider" />
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm delete',
  onConfirm,
  onCancel,
  loading = false,
  danger = true,
  extra,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  danger?: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <div className="flex flex-col gap-4">
        <p className="body-6 text-[#4b433d]">{description}</p>
        {extra}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button
            type="button"
            className={danger ? 'btn-danger' : 'btn-primary'}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 rounded-lg bg-[#ece0cf] animate-pulse" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="es-surface p-8 md:p-12 flex flex-col items-center justify-center text-center gap-4">
      <div className="w-12 h-12 rounded-xl bg-[#f4ebdd] border border-[#e3d3bd] flex items-center justify-center text-[#572b35]">
        {icon}
      </div>
      <div className="max-w-md">
        <h3 className="title-2 text-[#252322]">{title}</h3>
        <p className="body-6 text-[#6b5e52] mt-1">{description}</p>
      </div>
      {actionLabel && onAction && (
        <button type="button" className="btn-primary mt-2" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="rounded-xl p-4 flex items-center justify-between gap-4 border"
      style={{ backgroundColor: 'var(--surface-error-subtle)', borderColor: 'var(--border-error)' }}
      role="alert"
    >
      <div className="flex items-center gap-3 min-w-0">
        <WarningCircle size={20} className="text-[#771f29] shrink-0" />
        <p className="body-6 text-[#771f29]">{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn-secondary shrink-0" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EventCoverImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-[#e3d3bd] flex flex-col items-center justify-center p-4 text-center">
        <span className="title-5 text-[#572b35]">EventSphere</span>
        <span className="caption-5 text-[#6b5e52] mt-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

export function Field({
  label,
  error,
  required,
  children,
  hint,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="title-4 text-[#252322]">
        {label}
        {required && <span className="text-[#9b2c38] ml-1">*</span>}
      </span>
      {children}
      {error && <span className="caption-4 text-[#771f29]">{error}</span>}
      {!error && hint && <span className="caption-5 text-[#6b5e52]">{hint}</span>}
    </label>
  );
}
