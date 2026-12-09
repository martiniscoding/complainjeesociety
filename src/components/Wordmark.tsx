import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The real JEE Society wordmark, keyed off its red artwork background so it
 * sits on the near-black page without a tile around it. The source square
 * (public/logo.png) is kept as-is and serves as the app icon.
 */
export function Wordmark({
  suffix,
  className,
}: {
  suffix?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Image
        src="/jee-society-wordmark.png"
        alt="JEE Society"
        width={696}
        height={131}
        priority
        className="h-6 w-auto sm:h-7"
      />
      {suffix ? (
        <span className="border-l border-line pl-3 font-display text-lg leading-none font-light text-muted sm:text-xl">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}
