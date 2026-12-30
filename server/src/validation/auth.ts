import { z } from "zod";

function personName(label: string) {
  const required = `Enter your ${label}.`;
  return z
    .string(required)
    .trim()
    .min(1, required)
    .max(60, `Use 60 characters or fewer for your ${label}.`)
    .refine((value) => !value.includes("\0"), `Enter a valid ${label}.`);
}

const email = z
  .string("Enter your email address.")
  .trim()
  .min(1, "Enter your email address.")
  .max(254, "Use 254 characters or fewer for your email address.")
  .pipe(z.email("Enter a valid email address."));

const password = z
  .string("Enter your password.")
  .min(1, "Enter your password.")
  .max(128, "Use 128 characters or fewer for your password.");

// Preserve optional Better Auth fields such as rememberMe and callbackURL.
export const signInSchema = z.looseObject({ email, password });
export const signUpSchema = z.looseObject({
  name: personName("first name"),
  lastName: personName("last name"),
  email,
  password: password
    .min(8, "Use at least 8 characters for your password.")
    .refine(
      (value) => value.trim().length > 0,
      "Your password cannot contain only spaces.",
    ),
});
