import { ComplaintForm } from "@/components/ComplaintForm";
import { TrustNotes } from "@/components/TrustNotes";
import { Wordmark } from "@/components/Wordmark";

export default function HomePage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-line">
        <div className="mx-auto w-full max-w-xl px-5 py-5 sm:px-6">
          <Wordmark />
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-5 pt-10 pb-16 sm:px-6 sm:pt-14">
        <h1 className="font-display text-[2.5rem] leading-[1.05] font-normal tracking-[-0.02em] text-paper sm:text-5xl">
          Raise a Complaint
        </h1>
        <div className="mt-4 max-w-md space-y-3 text-[0.9375rem] leading-relaxed text-muted">
          <p>
            Is there any complaint related to your mentor or head of mentor,
            which you directly want to share with Sreyash Bhaiya? Share it here.
          </p>
          <p>
            Remember, not every complaint is meant to be posted here. Try to
            once solve it directly with the mentor or head of mentor, and come
            to us only if necessary.
          </p>
        </div>

        <div className="mt-8">
          <TrustNotes />
        </div>

        <div className="mt-8">
          <ComplaintForm />
        </div>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto w-full max-w-xl px-5 py-6 sm:px-6">
          <p className="text-[0.8125rem] text-faint">
            JEE Society — complaints go straight to Sreyash Bhaiya, and nowhere
            else.
          </p>
        </div>
      </footer>
    </div>
  );
}
