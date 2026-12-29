import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'info', duration = 4200) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  const toast = {
    success: (msg) => showToast(msg, 'success'),
    error: (msg) => showToast(msg, 'error', 5500),
    info: (msg) => showToast(msg, 'info'),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const Icon =
            t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
          const colorClass =
            t.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#1E293B] text-emerald-700 dark:text-emerald-300'
              : t.type === 'error'
              ? 'border-rose-200 dark:border-rose-800/70 bg-white dark:bg-[#1E293B] text-rose-700 dark:text-rose-300'
              : 'border-[#BFDBFE] dark:border-blue-800/70 bg-white dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#93C5FD]';

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-card text-sm ${colorClass}`}
            >
              <Icon className="w-4 h-4 mt-0.5 shrink-0" />
              <p className="flex-1 text-[#0F172A] dark:text-[#F8FAFC] leading-snug">{t.message}</p>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white transition"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
