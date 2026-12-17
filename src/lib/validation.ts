import { z } from "zod";

export const COMPLAINT_MIN = 10;
export const COMPLAINT_MAX = 2000;
const NAME_MAX = 120;

/**
 * Turnstile bits shared by the browser and the server. They live here, not in
 * `lib/turnstile.ts`, so the client bundle never pulls in the verifier.
 */
/** Tags the widget so a token minted for another form can't be spent here. */
export const TURNSTILE_ACTION = "complaint";
/** Cloudflare rejects anything longer, so neither do we. */
export const TURNSTILE_TOKEN_MAX = 2048;

/** What the public form posts. `website` is the honeypot — real people leave it empty. */
export const complaintInputSchema = z.object({
  studentName: z
    .string({ error: "Enter your full name." })
    .trim()
    .min(1, "Enter your full name.")
    .max(NAME_MAX, `Keep this under ${NAME_MAX} characters.`),
  mentorName: z
    .string({ error: "Enter your mentor's full name." })
    .trim()
    .min(1, "Enter your mentor's full name.")
    .max(NAME_MAX, `Keep this under ${NAME_MAX} characters.`),
  headMentorName: z
    .string({ error: "Enter your head of mentor's full name." })
    .trim()
    .min(1, "Enter your head of mentor's full name.")
    .max(NAME_MAX, `Keep this under ${NAME_MAX} characters.`),
  complaint: z
    .string({ error: "Write your complaint." })
    .trim()
    .min(COMPLAINT_MIN, `Write at least ${COMPLAINT_MIN} characters.`)
    .max(COMPLAINT_MAX, `Keep your complaint under ${COMPLAINT_MAX} characters.`),
  // The honeypot carries no constraint: a filled one is handled before
  // validation runs, so a bot never learns it tripped a trap.
  website: z.string().optional(),
});

export type ComplaintInput = z.infer<typeof complaintInputSchema>;

/**
 * What the API actually accepts. The Turnstile token lives here rather than in
 * `complaintInputSchema` so the form can validate its visible fields without
 * producing an error for an input nobody can see or fix by typing.
 */
export const complaintSubmissionSchema = complaintInputSchema.extend({
  turnstileToken: z
    .string({ error: "Complete the verification check below." })
    .min(1, "Complete the verification check below.")
    .max(TURNSTILE_TOKEN_MAX),
});

export type ComplaintSubmission = z.infer<typeof complaintSubmissionSchema>;

export const adminLoginSchema = z.object({
  password: z.string().min(1, "Enter the admin password."),
});

export const complaintFilterSchema = z
  .enum(["all", "pending", "resolved"])
  .catch("all");

export type ComplaintFilter = z.infer<typeof complaintFilterSchema>;

export const patchComplaintSchema = z.object({
  isResolved: z.boolean(),
});

/** Field-keyed messages for the form, from a failed parse. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !out[key]) out[key] = issue.message;
  }
  return out;
}
