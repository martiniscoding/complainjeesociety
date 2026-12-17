"use client";

export function SearchBar({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint"
      >
        <circle
          cx="7"
          cy="7"
          r="4.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M10.6 10.6 14 14"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search by student, mentor or head"
        aria-label="Search complaints by student, mentor or head of mentor name"
        maxLength={120}
        className="w-full rounded-control border border-line bg-field py-2.5 pr-3 pl-9 text-[0.9375rem] text-paper transition-colors placeholder:text-faint hover:border-line-strong focus:border-royal-bright focus:outline-none"
      />
    </div>
  );
}
