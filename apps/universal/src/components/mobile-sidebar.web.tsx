import { useEffect, useRef } from 'react';

import type { MobileSidebarProps } from './mobile-sidebar';

export function MobileSidebar({ open, label, onClose, children }: MobileSidebarProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) {
      dialog.current?.close();
      return;
    }

    const desktop = window.matchMedia('(min-width: 1024px)');
    if (desktop.matches) {
      onClose();
      return;
    }

    dialog.current?.showModal();
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) onClose();
    }
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [open, onClose]);

  return (
    <dialog
      ref={dialog}
      id="mobile-navigation"
      aria-label={label}
      className="fixed inset-y-0 left-0 right-auto m-0 h-full max-h-none w-[calc(100%-2.75rem)] max-w-xs overscroll-contain border-r border-line bg-panel p-0 text-ink backdrop:bg-black/55"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && <div className="flex min-h-full flex-col">{children}</div>}
    </dialog>
  );
}
