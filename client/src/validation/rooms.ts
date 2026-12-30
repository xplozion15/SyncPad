import { z } from "zod";

export const roomIdSchema = z
  .string("Enter a room ID.")
  .trim()
  .min(1, "Enter a room ID.")
  .pipe(z.uuid("Enter a valid room ID.").toLowerCase());

const roomPassword = z
  .string("Enter the room password.")
  .min(1, "Enter the room password.");

export const createRoomSchema = z.object({
  title: z
    .string("Enter a valid room name.")
    .trim()
    .max(100, "Use 100 characters or fewer for the room name.")
    .refine((value) => !value.includes("\0"), "Enter a valid room name.")
    .optional(),
  password: roomPassword
    .min(8, "Use at least 8 characters for the room password.")
    .max(128, "Use 128 characters or fewer for the room password.")
    .refine(
      (value) => value.trim().length > 0,
      "The room password cannot contain only spaces.",
    )
    .optional(),
});

// Older rooms may have passwords outside the new creation limits.
export const unlockRoomSchema = z.object({ password: roomPassword });

export const tokenSchema = z.object({
  identity: z.object(
    {
      name: z
        .string("Enter a collaborator name.")
        .trim()
        .min(1, "Enter a collaborator name.")
        .max(40, "Use 40 characters or fewer for the collaborator name."),
      color: z
        .string("Choose a valid cursor color.")
        .regex(/^#[0-9a-f]{6}$/i, "Choose a valid cursor color."),
    },
    "Provide a collaborator name and cursor color.",
  ),
  password: roomPassword.optional(),
});

const emptySummary = "Add some text before generating a summary.";
export const summarySchema = z.object({
  text: z
    .string(emptySummary)
    .max(30_000, "This document exceeds the 30,000-character summary limit.")
    .refine((value) => value.trim().length > 0, emptySummary),
});

export type Collaborator = z.infer<typeof tokenSchema>["identity"];
export type CreateRoomInput = z.infer<typeof createRoomSchema>;
