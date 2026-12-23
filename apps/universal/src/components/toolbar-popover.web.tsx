import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export const domFocusStyle = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
export const toolbarIconStyle = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface text-accent hover:bg-accent-panel active:bg-accent-panel ${domFocusStyle}`;

export function ToolbarPopover({ label, panelLabel, placement, icon, children }: {
  label: string;
  panelLabel?: string;
  placement: string;
  icon: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !wrapper.current?.contains(event.target)) setOpen(false);
    }

    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function close() {
    trigger.current?.focus();
    setOpen(false);
  }

  return (
    <div
      ref={wrapper}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        title={label}
        className={`${toolbarIconStyle} aria-expanded:bg-accent-panel`}
        onClick={() => setOpen((expanded) => !expanded)}
      >
        {icon}
      </button>
      <div
        id={panelId}
        hidden={!open}
        role="group"
        aria-label={panelLabel ?? label}
        className={`absolute z-10 rounded-xl border border-line bg-panel shadow-lg ${placement}`}
      >
        {children(close)}
      </div>
    </div>
  );
}
