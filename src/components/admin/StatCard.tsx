import { cn } from "@/lib/utils";

/**
 * Three readings of the same inbox, set in one band rather than three floating
 * cards — the hairlines carry the grouping.
 */
export function StatCard({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: number;
  emphasis?: boolean;
}) {
  return (
    <div className="px-4 py-4 sm:px-5">
      <p
        className={cn(
          "font-display text-3xl leading-none tabular-nums sm:text-[2.25rem]",
          emphasis && value > 0 ? "text-royal-bright" : "text-paper",
        )}
      >
        {value}
      </p>
      <p className="mt-2 text-[0.8125rem] text-muted">{label}</p>
    </div>
  );
}

export function StatBand({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 divide-x divide-line rounded-panel border border-line bg-panel">
      {children}
    </div>
  );
}
