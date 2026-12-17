"use client";

import { useCallback, useEffect, useId, useState } from "react";
import type { ComplaintRecord } from "@/lib/types";
import { cn, formatDateTime, relativeDay } from "@/lib/utils";

export function ComplaintRow({
  complaint,
  pending,
  onToggle,
}: {
  complaint: ComplaintRecord;
  /** A toggle is in flight — the checkbox stays put but can't be re-clicked. */
  pending: boolean;
  onToggle: (next: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const [body, setBody] = useState<HTMLParagraphElement | null>(null);
  const checkboxId = useId();
  const bodyId = `${checkboxId}-body`;

  // Offer "Show more" only when the text is really cut off at this width, so a
  // short complaint on a wide screen doesn't get a toggle that does nothing.
  useEffect(() => {
    if (!body) return;
    const measure = () => setClamped(body.scrollHeight - body.clientHeight > 1);
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [body]);

  const resolved = complaint.isResolved;
  const canExpand = expanded || clamped;

  const toggleExpanded = useCallback(() => setExpanded((prev) => !prev), []);

  return (
    <article
      className={cn(
        "px-4 py-4 transition-opacity sm:px-5 sm:py-5",
        resolved && "opacity-55",
      )}
    >
      <div className="flex gap-3.5 sm:gap-4">
        <input
          id={checkboxId}
          type="checkbox"
          className="mt-0.5"
          checked={resolved}
          disabled={pending}
          onChange={(event) => onToggle(event.target.checked)}
        />
        <label htmlFor={checkboxId} className="sr-only">
          {resolved
            ? `Mark ${complaint.studentName}'s complaint as not resolved`
            : `Mark ${complaint.studentName}'s complaint as resolved`}
        </label>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-4">
            <h3
              className={cn(
                "min-w-0 text-[0.9375rem] leading-snug",
                resolved && "line-through decoration-faint",
              )}
            >
              <span className="font-medium text-paper">
                {complaint.studentName}
              </span>
              <span className="text-muted"> about </span>
              <span className="font-medium text-paper">
                {complaint.mentorName}
              </span>
            </h3>

            <time
              dateTime={complaint.createdAt}
              title={formatDateTime(complaint.createdAt)}
              className="shrink-0 text-[0.8125rem] whitespace-nowrap text-faint tabular-nums"
            >
              {relativeDay(complaint.createdAt)}
            </time>
          </div>

          {complaint.headMentorName ? (
            <p className="mt-1 text-[0.8125rem] text-faint">
              Head of mentor: {complaint.headMentorName}
            </p>
          ) : null}

          <p
            id={bodyId}
            ref={setBody}
            className={cn(
              "mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-wrap text-muted",
              !expanded && "line-clamp-3",
            )}
          >
            {complaint.complaint}
          </p>

          {canExpand ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={bodyId}
              onClick={toggleExpanded}
              className="mt-2 rounded text-[0.8125rem] font-medium text-royal-bright transition-colors hover:text-[#ff6b77]"
            >
              {expanded ? "Show less" : "Show more"}
            </button>
          ) : null}

          {resolved && complaint.resolvedAt ? (
            <p className="mt-2.5 text-[0.75rem] text-faint">
              Resolved {relativeDay(complaint.resolvedAt)}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
