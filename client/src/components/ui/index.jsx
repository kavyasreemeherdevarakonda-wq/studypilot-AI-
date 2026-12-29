import React from 'react';
import { Loader2, X, AlertTriangle } from 'lucide-react';

export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`bg-white dark:bg-[#111827] border border-[#E7E2DA] dark:border-[#1E293B] rounded-2xl shadow-soft transition-colors ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-[#3B82F6] hover:bg-[#2563EB] text-white shadow-sm dark:bg-[#60A5FA] dark:hover:bg-[#3B82F6] dark:text-[#0B1120] font-semibold',
    secondary:
      'bg-[#F2ECE4] hover:bg-[#E7E2DA] text-[#0F172A] dark:bg-[#1E293B] dark:hover:bg-[#334155] dark:text-[#F8FAFC] font-medium',
    outline:
      'border border-[#E7E2DA] dark:border-[#334155] bg-white dark:bg-[#111827] hover:bg-[#FAF8F5] dark:hover:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] font-medium',
    ghost:
      'hover:bg-[#F2ECE4] dark:hover:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1] font-medium',
    danger:
      'bg-rose-500 hover:bg-rose-600 text-white font-semibold',
    dangerOutline:
      'border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium',
    success:
      'bg-emerald-500 hover:bg-emerald-600 text-white font-semibold',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
    md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
    lg: 'px-5 py-3 text-sm rounded-xl gap-2',
    icon: 'p-2 rounded-xl',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/50 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export function Badge({ tone = 'neutral', className = '', children }) {
  const tones = {
    neutral: 'bg-[#F2ECE4] text-[#475569] dark:bg-[#1E293B] dark:text-[#CBD5E1]',
    blue: 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-blue-950/60 dark:text-[#93C5FD]',
    green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    purple: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Input({ label, error, className = '', id, ...props }) {
  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full rounded-xl border bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/50 transition ${
          error
            ? 'border-rose-400 focus:ring-rose-400/40'
            : 'border-[#E7E2DA] dark:border-[#334155] focus:border-[#3B82F6]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export function Select({ label, error, className = '', id, children, ...props }) {
  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]"
        >
          {label}
        </label>
      )}
      <select
        id={id}
        className={`w-full rounded-xl border bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/50 transition ${
          error
            ? 'border-rose-400 focus:ring-rose-400/40'
            : 'border-[#E7E2DA] dark:border-[#334155] focus:border-[#3B82F6]'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export function Textarea({ label, error, className = '', id, ...props }) {
  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]"
        >
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={`w-full rounded-xl border bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/50 transition resize-none ${
          error
            ? 'border-rose-400 focus:ring-rose-400/40'
            : 'border-[#E7E2DA] dark:border-[#334155] focus:border-[#3B82F6]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export function Modal({ open, onClose, title, description, maxWidth = 'max-w-lg', children }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#0F172A]/45 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111827] border border-[#E7E2DA] dark:border-[#1E293B] shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E7E2DA] dark:border-[#1E293B] px-6 py-4 sticky top-0 bg-white dark:bg-[#111827] z-10">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">{title}</h2>
            {description && (
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#64748B] hover:bg-[#F2ECE4] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-white transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm action',
  message,
  confirmText = 'Delete',
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">{message}</p>
        </div>
        <div className="flex items-center justify-end gap-2.5">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={loading}>
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#F2ECE4] dark:bg-[#1E293B] text-[#3B82F6] dark:text-[#60A5FA] flex items-center justify-center mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">{title}</h3>
      {description && (
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-sm mt-1.5 leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading...', fullPage = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-[#64748B] dark:text-[#94A3B8] ${
        fullPage ? 'min-h-screen bg-[#FAF8F5] dark:bg-[#0B1120]' : 'py-16'
      }`}
    >
      <Loader2 className="w-7 h-7 animate-spin text-[#3B82F6] dark:text-[#60A5FA]" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
