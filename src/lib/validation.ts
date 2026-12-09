import { z } from "zod";

export const COMPLAINT_MIN = 10;
export const COMPLAINT_MAX = 2000;
const NAME_MAX = 120;

/** What the public form posts. `website` is the honeypot — real people leave it empty. */
export const complaintInputSchema = z.object({
  mentorName: z
    .string()
    .trim()
    .min(1, "Enter your mentor's name.")
    .max(NAME_MAX, `Keep this under ${NAME_MAX} characters.`),
  studentName: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(NAME_MAX, `Keep this under ${NAME_MAX} characters.`),
  complaint: z
    .string()
    .trim()
    .min(COMPLAINT_MIN, `Write at least ${COMPLAINT_MIN} characters.`)
    .max(COMPLAINT_MAX, `Keep your complaint under ${COMPLAINT_MAX} characters.`),
  // The honeypot carries no constraint: a filled one is handled before
  // validation runs, so a bot never learns it tripped a trap.
  website: z.string().optional(),
});

export type ComplaintInput = z.infer<typeof complaintInputSchema>;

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
