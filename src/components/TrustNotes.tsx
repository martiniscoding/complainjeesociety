import { Seal } from "@/components/Seal";

/**
 * The two promises that decide whether a nervous student types the truth.
 * They're set in the serif, so they read as a note from a person rather than
 * as interface chrome.
 */
export function TrustNotes() {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-panel border border-line bg-panel px-4 py-4 sm:px-5">
        <Seal className="mt-0.5" />
        <p className="font-display text-[1.0625rem] leading-relaxed text-paper italic sm:text-lg">
          Every message will be read personally by Sreyash Bhaiya.
        </p>
      </div>

      <div className="rounded-panel border border-line border-l-2 border-l-royal bg-panel px-4 py-4 sm:px-5">
        <p className="font-display text-[1.0625rem] leading-relaxed text-muted italic sm:text-lg">
          Don&rsquo;t worry, the mentor will not know about your complaint.
          Your identity is completely confidential.
        </p>
      </div>
    </div>
  );
}
