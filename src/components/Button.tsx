"use client";

import { cn } from "@/lib/utils";

type Variant = "primary" | "quiet";

const base =
  "inline-flex items-center justify-center gap-2 rounded-control px-4 py-2.5 text-[0.9375rem] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  primary:
    "bg-royal text-on-accent hover:bg-[#e22b42] disabled:hover:bg-royal",
  quiet:
    "border border-line bg-panel text-paper hover:border-line-strong hover:bg-field",
};

export function Button({
  variant = "primary",
  loading = false,
  children,
  className,
  disabled,
  ...props
}: {
  variant?: Variant;
  loading?: boolean;
} & React.ComponentPropsWithRef<"button">) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cn(base, variants[variant], className)}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

function Spinner() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-4 animate-spin motion-reduce:animate-none"
    >
      <circle
        cx="8"
        cy="8"
        r="6.5"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.3"
        strokeWidth="2"
      />
      <path
        d="M8 1.5A6.5 6.5 0 0 1 14.5 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
