import { useCallback, useState } from 'react';
import { APP_CONFIG } from '../config/app.config';
import type { ToastMessage } from '../types';

export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (variant: ToastMessage['variant'], message: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, variant, message }]);

      // Errors stay until closed; success/info auto-dismiss per DESIGN.md (4s)
      if (variant !== 'error') {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, APP_CONFIG.TOAST_AUTO_DISMISS_MS);
      }
      return id;
    },
    []
  );

  return { toasts, showToast, dismissToast };
}
