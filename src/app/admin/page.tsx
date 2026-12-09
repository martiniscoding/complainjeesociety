import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { Wordmark } from "@/components/Wordmark";

export const metadata: Metadata = {
  title: "JEE Society Admin",
};

export const dynamic = "force-dynamic";

export default function AdminPage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <Wordmark suffix="Admin" />
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-5 pt-8 pb-16 sm:px-6 sm:pt-10">
        <AdminDashboard />
      </main>
    </div>
  );
}
