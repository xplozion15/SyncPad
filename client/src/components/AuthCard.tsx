import type { ReactNode } from "react";

function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-5 py-10 font-mono sm:py-14">
      <section className="w-full max-w-md rounded-xl border border-(--border) bg-(--surface) p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-(--muted)">{description}</p>
        <div className="mt-7">{children}</div>
      </section>
    </main>
  );
}

export { AuthCard };
