import { CheckCircle2, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  if (!message) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm">
      <div className="flex items-center gap-3 bg-[#0B1E3B] text-white px-4 py-3 rounded-xl shadow-lg border border-white/10">
        <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
        <p className="text-sm font-medium leading-snug">{message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dispensar aviso"
          className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
