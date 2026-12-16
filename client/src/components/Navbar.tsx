import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { authClient } from "../lib/auth-client";

function Navbar() {
  const { data: session, isPending } = authClient.useSession();
  const [isDark, setIsDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    localStorage.setItem("theme", isDark ? "dark" : "light");
  }, [isDark]);

  async function handleSignOut() {
    await authClient.signOut();
  }

  return (
    <header className="sticky top-0 z-10 border-b border-(--border) bg-(--bg) px-5">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between">
        <Link className="text-lg font-bold tracking-tight" to="/">SyncPad</Link>
        <nav className="hidden items-center gap-6 text-sm text-(--muted) md:flex">
          <a className="text-(--fg)" href="#home">Home</a>
          <a href="#how-it-works">How it works</a>
          <a href="#about">About</a>
        </nav>
        <div className="flex items-center gap-3">
          <button className="grid size-8 place-items-center rounded-md border border-(--border) text-(--muted) hover:text-(--fg)" onClick={() => setIsDark((current) => !current)}>
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {isPending ? null : session ? (
            <button className="text-sm text-(--muted) hover:text-(--fg)" onClick={handleSignOut}>Sign out</button>
          ) : (
            <Link className="rounded-md border border-(--border) px-3 py-1.5 text-sm hover:border-(--fg)" to="/sign-in">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}

export { Navbar };
