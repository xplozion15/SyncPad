import { useState, type SubmitEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { authClient } from "../lib/auth-client";

function LoginForm() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const result = await authClient.signIn.email({
        email: form.email,
        password: form.password,
      });
      if (result.error)
        setError(result.error.message || "Something went wrong.");
      else navigate(searchParams.get("returnTo") || "/");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="mb-6 text-2xl font-bold">Sign in</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          Email
          <input
            className="w-full rounded border border-slate-300 px-3 py-2"
            name="email"
            value={form.email}
            onChange={(event) =>
              setForm({ ...form, email: event.target.value })
            }
            type="email"
            required
            autoComplete="email"
          />
        </label>
        <label className="block">
          Password
          <input
            className="w-full rounded border border-slate-300 px-3 py-2"
            name="password"
            value={form.password}
            onChange={(event) =>
              setForm({ ...form, password: event.target.value })
            }
            type="password"
            required
            autoComplete="current-password"
          />
        </label>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        <button
          disabled={pending}
          className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
        >
          {pending ? "Please wait…" : "Sign in"}
        </button>
      </form>
      <p className="mt-4">
        <Link className="underline" to="/sign-up">
          Need an account? Sign up
        </Link>
      </p>
    </main>
  );
}
export { LoginForm };
