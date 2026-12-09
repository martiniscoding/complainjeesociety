"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

const controlClass =
  "w-full rounded-control border bg-field px-3.5 py-2.5 text-[0.9375rem] text-paper transition-colors placeholder:text-faint focus:border-royal-bright focus:outline-none disabled:opacity-60";

// Border colour lives here, not in controlClass: two border-color utilities on
// one element resolve by stylesheet order, not by the order they are written.
const borderClass = (error?: string) =>
  error ? "border-alarm" : "border-line hover:border-line-strong";

type BaseProps = {
  label: string;
  error?: string;
  hint?: React.ReactNode;
  /** Rendered at the far end of the label row — the character counter. */
  meta?: React.ReactNode;
};

export function TextField({
  label,
  error,
  hint,
  meta,
  className,
  ...props
}: BaseProps & React.ComponentPropsWithRef<"input">) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={id} label={label} meta={meta} />
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn(controlClass, borderClass(error), className)}
      />
      <FieldFooter error={error} errorId={errorId} hint={hint} hintId={hintId} />
    </div>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  meta,
  className,
  ...props
}: BaseProps & React.ComponentPropsWithRef<"textarea">) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={id} label={label} meta={meta} />
      <textarea
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn(
          controlClass,
          borderClass(error),
          "min-h-40 resize-y leading-relaxed",
          className,
        )}
      />
      <FieldFooter error={error} errorId={errorId} hint={hint} hintId={hintId} />
    </div>
  );
}

function FieldLabel({
  htmlFor,
  label,
  meta,
}: {
  htmlFor: string;
  label: string;
  meta?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <label
        htmlFor={htmlFor}
        className="text-[0.8125rem] font-medium text-muted"
      >
        {label}
      </label>
      {meta}
    </div>
  );
}

function FieldFooter({
  error,
  errorId,
  hint,
  hintId,
}: {
  error?: string;
  errorId: string;
  hint?: React.ReactNode;
  hintId: string;
}) {
  if (error) {
    return (
      <p id={errorId} className="text-[0.8125rem] text-alarm">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={hintId} className="text-[0.8125rem] text-faint">
        {hint}
      </p>
    );
  }
  return null;
}
