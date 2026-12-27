import { Link } from "react-router";

function HowItWorksPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16 font-mono sm:py-24">
      <h1 className="text-4xl font-semibold tracking-tight">How it works</h1>
      <p className="mt-4 text-sm leading-6 text-(--muted)">From an idea to a shared space in three steps.</p>
      <ol className="mt-10 grid gap-4 sm:grid-cols-3">
        <li className="rounded-xl border border-(--border) bg-(--surface) p-6"><span className="text-xs text-(--muted)">01</span><h2 className="mt-4 font-semibold">Create a room</h2><p className="mt-2 text-sm leading-6 text-(--muted)">Give your room a name and add a password if you like.</p></li>
        <li className="rounded-xl border border-(--border) bg-(--surface) p-6"><span className="text-xs text-(--muted)">02</span><h2 className="mt-4 font-semibold">Share the link</h2><p className="mt-2 text-sm leading-6 text-(--muted)">Invite others to open the same room.</p></li>
        <li className="rounded-xl border border-(--border) bg-(--surface) p-6"><span className="text-xs text-(--muted)">03</span><h2 className="mt-4 font-semibold">Write together</h2><p className="mt-2 text-sm leading-6 text-(--muted)">Edit together and see changes as they happen.</p></li>
      </ol>
      <Link className="mt-10 inline-block rounded-md bg-(--fg) px-5 py-3 text-sm text-(--bg)" to="/">Create a room</Link>
    </main>
  );
}

export { HowItWorksPage };
