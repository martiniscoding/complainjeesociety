"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { TextAreaField, TextField } from "@/components/Field";
import { Toast } from "@/components/Toast";
import {
  TurnstileWidget,
  type TurnstileHandle,
} from "@/components/TurnstileWidget";
import {
  COMPLAINT_MAX,
  COMPLAINT_MIN,
  TURNSTILE_ENABLED,
  complaintInputSchema,
  fieldErrors,
} from "@/lib/validation";
import { cn } from "@/lib/utils";

type Values = {
  studentName: string;
  mentorName: string;
  headMentorName: string;
  complaint: string;
  website: string;
};

const EMPTY: Values = {
  studentName: "",
  mentorName: "",
  headMentorName: "",
  complaint: "",
  website: "",
};

export function ComplaintForm() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);

  const set = useCallback(
    (key: keyof Values) => (value: string) => {
      setValues((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [],
  );

  const dismissToast = useCallback(() => setToast(null), []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setToast(null);

    const parsed = complaintInputSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    // The widget normally solves in well under a second, so an empty token
    // here almost always means the page just loaded. With the check off there
    // is no widget and nothing to wait for.
    if (TURNSTILE_ENABLED && !turnstileToken) {
      setToast(
        "Just finishing the verification check — try again in a moment.",
      );
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // `undefined` is dropped by JSON.stringify; `null` would not be, and
        // the schema takes a string or nothing at all.
        body: JSON.stringify({
          ...parsed.data,
          turnstileToken: turnstileToken ?? undefined,
        }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        // A token is single-use and may already be spent, so always take a
        // fresh one rather than retrying with one the server could reject.
        turnstileRef.current?.reset();
        if (payload?.fields) setErrors(payload.fields);
        setToast(
          payload?.error ??
            "We couldn't send your complaint. Check your connection and try again.",
        );
        return;
      }

      setValues(EMPTY);
      setSent(true);
    } catch {
      turnstileRef.current?.reset();
      setToast(
        "We couldn't reach the server. Check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function startOver() {
    setSent(false);
    setErrors({});
    setValues(EMPTY);
    requestAnimationFrame(() => firstFieldRef.current?.focus());
  }

  if (sent) {
    return <SentNote onStartOver={startOver} />;
  }

  const length = values.complaint.trim().length;
  const tooLong = length > COMPLAINT_MAX;
  const counterTone = tooLong
    ? "text-alarm"
    : length > COMPLAINT_MAX - 200
      ? "text-royal-bright"
      : "text-faint";

  return (
    <>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-panel border border-line bg-panel p-5 sm:p-6"
      >
        <TextField
          ref={firstFieldRef}
          label="Your full name"
          name="studentName"
          value={values.studentName}
          onChange={(event) => set("studentName")(event.target.value)}
          autoComplete="off"
          maxLength={120}
          required
          error={errors.studentName}
        />

        <TextField
          label="Mentor's full name"
          name="mentorName"
          value={values.mentorName}
          onChange={(event) => set("mentorName")(event.target.value)}
          autoComplete="off"
          maxLength={120}
          required
          error={errors.mentorName}
        />

        <TextField
          label="Head of mentor's full name"
          name="headMentorName"
          value={values.headMentorName}
          onChange={(event) => set("headMentorName")(event.target.value)}
          autoComplete="off"
          maxLength={120}
          required
          error={errors.headMentorName}
        />

        <TextAreaField
          label="Your complaint"
          name="complaint"
          value={values.complaint}
          onChange={(event) => set("complaint")(event.target.value)}
          maxLength={COMPLAINT_MAX}
          required
          error={errors.complaint}
          hint={
            length > 0 && length < COMPLAINT_MIN
              ? `A little more — at least ${COMPLAINT_MIN} characters.`
              : undefined
          }
          meta={
            <span
              className={cn("text-[0.8125rem] tabular-nums", counterTone)}
              aria-live="polite"
            >
              {length} / {COMPLAINT_MAX}
            </span>
          }
        />

        {/* Honeypot. Hidden from people, irresistible to bots. */}
        <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="website">Website</label>
          <input
            id="website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={values.website}
            onChange={(event) => set("website")(event.target.value)}
          />
        </div>

        {TURNSTILE_ENABLED ? (
          <TurnstileWidget
            onToken={setTurnstileToken}
            ref={turnstileRef}
            className="pt-1"
          />
        ) : null}

        <div className="pt-1">
          <Button type="submit" loading={submitting} className="w-full sm:w-auto">
            {submitting ? "Sending…" : "Submit Complaint"}
          </Button>
        </div>
      </form>

      {toast ? <Toast message={toast} onDismiss={dismissToast} /> : null}
    </>
  );
}

function SentNote({ onStartOver }: { onStartOver: () => void }) {
  return (
    <div
      className="animate-seal-in rounded-panel border border-line bg-panel p-6 text-center sm:p-8"
      role="status"
    >
      <span
        aria-hidden="true"
        className="animate-seal-stamp mx-auto flex size-14 items-center justify-center rounded-full border border-royal-deep bg-royal-ghost"
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
          <path
            d="M5 12.5 10 17.5 19 7"
            stroke="var(--color-royal-bright)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      <p className="mt-5 font-display text-2xl leading-snug text-paper">
        Thank you. Your complaint has been sent to Sreyash Bhaiya.
      </p>
      <p className="mx-auto mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
        It&rsquo;s sealed. Your mentor will never see it, and never find out you
        wrote in.
      </p>

      <Button variant="quiet" onClick={onStartOver} className="mt-6">
        Submit another complaint
      </Button>
    </div>
  );
}
