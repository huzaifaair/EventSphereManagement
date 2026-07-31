import { CheckCircle2, XCircle } from "lucide-react";

export function Toast({ toast, onClose }) {
  if (!toast) return null;
  return (
    <div className={`toast ${toast.type || "success"}`} role="status">
      {toast.type === "error" ? <XCircle /> : <CheckCircle2 />}
      <span>{toast.message}</span>
      <button onClick={onClose} aria-label="Dismiss notification">×</button>
    </div>
  );
}
