import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/LoginForm";
import { Wordmark } from "@/components/Wordmark";

export const metadata: Metadata = {
  title: "Sign in — JEE Society Admin",
};

export const dynamic = "force-dynamic";

/** Only ever send people back inside this app. */
function safeRedirect(from: string | string[] | undefined): string {
  const value = Array.isArray(from) ? from[0] : from;
  if (value && value.startsWith("/admin") && !value.startsWith("//")) {
    return value;
  }
  return "/admin";
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { from } = await searchParams;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-16 sm:px-6">
      <Wordmark suffix="Admin" />
      <h1 className="mt-7 font-display text-3xl leading-tight tracking-[-0.02em] text-paper">
        Sign in to read complaints
      </h1>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
        One password, kept by Sreyash Bhaiya.
      </p>

      <div className="mt-7">
        <LoginForm redirectTo={safeRedirect(from)} />
      </div>
    </main>
  );
}
