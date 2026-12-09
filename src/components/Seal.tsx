import { cn } from "@/lib/utils";

/**
 * The one piece of ornament on the site: a wax-seal mark. It stands for the
 * promise that a complaint travels sealed, so it only appears next to the
 * wordmark and the confidentiality note.
 */
export function Seal({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-royal-deep/70 bg-royal-ghost",
        className,
      )}
    >
      <span className="size-2 rounded-full bg-royal" />
    </span>
  );
}
