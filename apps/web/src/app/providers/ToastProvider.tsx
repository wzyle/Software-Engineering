import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Toast } from "@/components/ui/Toast";
import { ToastContext } from "@/hooks/useToast";

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const notify = useCallback((next: string) => {
    setMessage(next);
    setVersion((v) => v + 1);
  }, []);
  const dismiss = useCallback(() => setMessage(null), []);
  const api = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {message && <Toast key={version} message={message} onClose={dismiss} />}
    </ToastContext.Provider>
  );
}
