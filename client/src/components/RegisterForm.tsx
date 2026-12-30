import { signUpSchema, validationMessage } from "../validation";
import { useState, type SubmitEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { authClient } from "../lib/auth-client";
import { AuthCard } from "./AuthCard";

function RegisterForm() {
  const [form, setForm] = useState({
    name: "",
    lastName: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsed = signUpSchema.safeParse(form);
    if (!parsed.success) {
      setError(validationMessage(parsed.error));
      return;
    }
    setPending(true);
    try {
      const result = await authClient.signUp.email(parsed.data);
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
    <AuthCard title="Create an account" description="Join SyncPad and start writing together.">
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          First name
          <input
            className="mt-2 w-full rounded-md border border-(--border) bg-(--bg) px-3 py-2.5 text-sm text-(--fg)"
            name="name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
            autoComplete="given-name"
          />
        </label>
        <label className="block text-sm font-medium">
          Last name
          <input
            className="mt-2 w-full rounded-md border border-(--border) bg-(--bg) px-3 py-2.5 text-sm text-(--fg)"
            name="lastName"
            value={form.lastName}
            onChange={(event) =>
              setForm({ ...form, lastName: event.target.value })
            }
            required
            autoComplete="family-name"
          />
        </label>
        </div>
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
            minLength={8}
            autoComplete="new-password"
          />
          <span className="mt-2 block text-xs font-normal text-(--muted)">At least 8 characters.</span>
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
          {pending ? "Please wait…" : "Sign up"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-(--muted)">
        Already have an account? <Link className="font-medium text-(--fg) underline underline-offset-4" to={`/sign-in${searchParams.toString() ? `?${searchParams}` : ""}`}>Sign in</Link>
      </p>
    </AuthCard>
  );
}
export { RegisterForm };
