import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface DrawerShellProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  widthClass?: string;
}

export function DrawerShell({
  open,
  title,
  onClose,
  children,
  footer,
  widthClass = 'max-w-[440px]',
}: DrawerShellProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className={`relative z-10 w-full ${widthClass} bg-white h-full flex flex-col shadow-2xl`}>
        <div className="px-5 py-4 bg-[#E60023] text-white flex items-center justify-between shrink-0">
          <h2 className="text-base font-bold truncate">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="px-5 py-4 border-t border-[#EFEFEF] bg-white shrink-0 shadow-[0_-4px_12px_rgba(0,0,0,0.04)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
