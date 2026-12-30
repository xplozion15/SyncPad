import { signInSchema, validationMessage } from "../validation";
import { useState, type SubmitEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { authClient } from "../lib/auth-client";
import { AuthCard } from "./AuthCard";

function LoginForm() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsed = signInSchema.safeParse(form);
    if (!parsed.success) {
      setError(validationMessage(parsed.error));
      return;
    }
    setPending(true);
    try {
      const result = await authClient.signIn.email(parsed.data);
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
    <AuthCard title="Welcome back" description="Sign in to continue to SyncPad.">
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <label className="block text-sm font-medium">
          Email
          <input
            className="mt-2 w-full rounded-md border border-(--border) bg-(--bg) px-3 py-2.5 text-sm text-(--fg)"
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
        <label className="block text-sm font-medium">
          Password
          <input
            className="mt-2 w-full rounded-md border border-(--border) bg-(--bg) px-3 py-2.5 text-sm text-(--fg)"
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
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <button
          disabled={pending}
          className="w-full rounded-md bg-(--fg) px-4 py-3 text-sm font-medium text-(--bg) disabled:opacity-50"
        >
          {pending ? "Please wait…" : "Sign in"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-(--muted)">
        Need an account? <Link className="font-medium text-(--fg) underline underline-offset-4" to={`/sign-up${searchParams.toString() ? `?${searchParams}` : ""}`}>Sign up</Link>
      </p>
    </AuthCard>
  );
}
export { LoginForm };
