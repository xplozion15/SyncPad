import type { ZodError } from "zod";

export * from "./auth.js";
export * from "./rooms.js";

export function validationMessage(error: ZodError) {
  const issue = error.issues[0];
  return !issue || (issue.path.length === 0 && issue.code === "invalid_type")
    ? "Provide valid request data."
    : issue.message;
}
