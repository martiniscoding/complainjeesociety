"use client";

import { useEffect } from "react";

/** A single error toast, bottom of the screen, dismissible and self-clearing. */
export function Toast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 7000);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-6">
      <div
        role="alert"
        className="animate-toast-in pointer-events-auto flex max-w-md items-start gap-3 rounded-panel border border-alarm/50 bg-panel px-4 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
      >
        <span
          aria-hidden="true"
          className="mt-1.5 size-2 shrink-0 rounded-full bg-alarm"
        />
        <p className="text-[0.875rem] leading-relaxed text-paper">{message}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="-m-1 ml-1 shrink-0 rounded p-1 text-faint transition-colors hover:text-paper"
        >
          <span className="sr-only">Dismiss</span>
          <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden="true">
            <path
              d="M1.5 1.5 12.5 12.5M12.5 1.5 1.5 12.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
