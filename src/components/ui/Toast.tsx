import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ToastMessage } from '../../types';
import { STRINGS } from '../../content/strings.en';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
}) => {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-[var(--space-lg)] right-[var(--space-lg)] z-[var(--z-toast)] flex flex-col gap-[var(--space-sm)] max-w-[var(--toast-max-width)] w-full pointer-events-none px-[var(--space-md)] sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon =
            toast.variant === 'success'
              ? CheckCircle2
              : toast.variant === 'error'
                ? AlertCircle
                : Info;

          const accentClass =
            toast.variant === 'success'
              ? 'text-[var(--color-success)]'
              : toast.variant === 'error'
                ? 'text-[var(--color-destructive)]'
                : 'text-[var(--color-secondary)]';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              role={toast.variant === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto bg-[var(--color-card)] text-[var(--color-foreground)] border border-[var(--color-border-strong)] rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] px-[var(--space-md)] py-[var(--space-sm)] flex items-center gap-[var(--space-sm)]"
            >
              <Icon
                className={`w-[var(--icon-md)] h-[var(--icon-md)] shrink-0 ${accentClass}`}
                aria-hidden="true"
              />
              <p className="text-[length:var(--text-sm)] flex-1">{toast.message}</p>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label={STRINGS.common.close}
                className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-sm)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] cursor-pointer cs-focus-ring shrink-0"
              >
                <X className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
