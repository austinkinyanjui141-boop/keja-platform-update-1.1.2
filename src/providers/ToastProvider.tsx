import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, X, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Toast = { id: number; message: string; kind: "success" | "error" };
const ToastContext = createContext<(message: string, kind?: Toast["kind"]) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify = useCallback((message: string, kind: Toast["kind"] = "success") => {
    const id = Date.now();
    setToasts(current => [...current, { id, message, kind }]);
    window.setTimeout(() => setToasts(current => current.filter(item => item.id !== id)), 4000);
  }, []);
  return <ToastContext.Provider value={notify}>
    {children}
    <div className="fixed bottom-5 right-5 z-[100] grid w-[min(90vw,360px)] gap-2">
      <AnimatePresence>{toasts.map(toast => <motion.div key={toast.id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lift ${toast.kind === "success" ? "bg-forest text-white" : "bg-red-600 text-white"}`}>
        {toast.kind === "success" ? <CheckCircle2 size={19}/> : <XCircle size={19}/>}<span className="flex-1">{toast.message}</span>
        <button aria-label="Dismiss notification" onClick={() => setToasts(current => current.filter(item => item.id !== toast.id))}><X size={17}/></button>
      </motion.div>)}</AnimatePresence>
    </div>
  </ToastContext.Provider>;
}

export const useToast = () => useContext(ToastContext);
