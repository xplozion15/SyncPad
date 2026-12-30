import type { ZodType } from "zod";
import {
  roomIdSchema,
  tokenSchema,
  validationMessage,
  type Collaborator,
  type CreateRoomInput,
} from "../validation";
import {
  createdSchema,
  errorResponseSchema,
  roomDetailsSchema,
  summaryResponseSchema,
  tokenResponseSchema,
  unlockedSchema,
} from "../validation/responses";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

export class RetryLater extends Error {
  constructor(
    message: string,
    readonly seconds: number,
    readonly limited: boolean,
  ) {
    super(message);
  }
}

async function roomRequest<T>(
  path: string,
  schema: ZodType<T>,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`${apiUrl}/api/rooms${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body = errorResponseSchema.safeParse(data).data;
    if (
      body?.retryAfter &&
      (response.status === 429 || response.status === 503)
    ) {
      throw new RetryLater(
        body.message || "Try again later.",
        body.retryAfter,
        response.status === 429,
      );
    }
    throw new Error(body?.message || "Something went wrong.");
  }
  const result = schema.safeParse(data);
  if (!result.success)
    throw new Error("Unexpected room response. Please try again.");
  return result.data;
}

export async function getRoom(roomId: string) {
  const parsed = roomIdSchema.safeParse(roomId);
  if (!parsed.success) throw new Error(validationMessage(parsed.error));
  return roomRequest(`/${parsed.data}`, roomDetailsSchema);
}

export function unlockRoom(roomId: string, password: string) {
  return roomRequest(`/${roomId}/access`, unlockedSchema, {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export async function getCollaborationToken(
  roomId: string,
  identity: Collaborator,
  password?: string,
) {
  const parsed = tokenSchema.safeParse({ identity, password });
  if (!parsed.success) throw new Error(validationMessage(parsed.error));
  return roomRequest(`/${roomId}/collaboration-token`, tokenResponseSchema, {
    method: "POST",
    body: JSON.stringify(parsed.data),
  });
}

export function summarizeRoom(roomId: string, text: string, token: string) {
  return roomRequest(`/${roomId}/summarize`, summaryResponseSchema, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text }),
  });
}

export function createRoom(input: CreateRoomInput) {
  return roomRequest("", createdSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
