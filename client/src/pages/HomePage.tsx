import { Link } from "react-router";
import { authClient } from "../lib/auth-client";
function HomePage() {
  const { data: session, isPending } = authClient.useSession();

  async function handleSignOut() {
    await authClient.signOut();
  }

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-3xl font-bold">SyncPad</h1>
      {isPending ? (
        <p>Loading…</p>
      ) : session ? (
        <div className="mt-4">
          <p>Welcome, {session.user.name}!</p>
          <button
            className="mt-4 rounded bg-slate-900 px-4 py-2 text-white"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        </div>
      ) : (
        <p className="mt-4">
          <Link className="mr-1 underline" to="/sign-in">
            Sign in
          </Link>
          or
          <Link className="ml-1 underline" to="/sign-up">
            create an account
          </Link>
          .
        </p>
      )}
    </main>
  );
}
export { HomePage };
