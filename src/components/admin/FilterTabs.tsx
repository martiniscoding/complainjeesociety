"use client";

import type { ComplaintFilter } from "@/lib/validation";
import { cn } from "@/lib/utils";

const TABS: Array<{ value: ComplaintFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
];

export function FilterTabs({
  value,
  onChange,
}: {
  value: ComplaintFilter;
  onChange: (next: ComplaintFilter) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Filter complaints"
      className="inline-flex rounded-control border border-line bg-panel p-1"
    >
      {TABS.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "rounded-[0.3rem] px-3.5 py-1.5 text-[0.875rem] font-medium transition-colors",
              active
                ? "bg-royal text-on-accent"
                : "text-muted hover:text-paper",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
