import { roomIdSchema, tokenSchema, validationMessage } from "../validation";
const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

export class RetryLater extends Error {
  constructor(message: string, readonly seconds: number, readonly limited: boolean) {
    super(message);
  }
}

type RoomDetails = {
  id: string;
  title: string | null;
  protected: boolean;
  document?: Record<string, unknown>;
};

async function roomRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
      retryAfter?: number;
    } | null;
    if (body?.retryAfter && (response.status === 429 || response.status === 503)) {
      throw new RetryLater(body.message || "Try again later.", body.retryAfter, response.status === 429);
    }
    throw new Error(body?.message || "Something went wrong.");
  }
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}

async function getRoom(roomId: string) {
  const parsed = roomIdSchema.safeParse(roomId);
  if (!parsed.success) throw new Error(validationMessage(parsed.error));
  return roomRequest<RoomDetails>(`/api/rooms/${encodeURIComponent(parsed.data)}`);
}

function unlockRoom(roomId: string, password: string) {
  return roomRequest<{ document: Record<string, unknown> }>(
    `/api/rooms/${roomId}/access`,
    {
      method: "POST",
      body: JSON.stringify({ password }),
    },
  );
}

function saveDocument(
  roomId: string,
  document: Record<string, unknown>,
  password?: string,
) {
  return roomRequest<void>(`/api/rooms/${roomId}/document`, {
    method: "PATCH",
    body: JSON.stringify({ document, password }),
  });
}

async function getCollaborationToken(roomId: string, identity: { name: string; color: string }, password?: string) {
  const parsed = tokenSchema.safeParse({ identity, password });
  if (!parsed.success) throw new Error(validationMessage(parsed.error));
  return roomRequest<{ token: string }>(`/api/rooms/${roomId}/collaboration-token`, {
    method: "POST",
    body: JSON.stringify(parsed.data),
  });
}

function summarizeRoom(roomId: string, text: string, token: string) {
  return roomRequest<{ summary: string }>(`/api/rooms/${encodeURIComponent(roomId)}/summarize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text }),
  });
}

function createRoom(title: string, password?: string) {
  return roomRequest<{ id: string; path: string }>("/api/rooms", {
    method: "POST",
    body: JSON.stringify({ title, password }),
  });
}

export { createRoom, getCollaborationToken, getRoom, saveDocument, summarizeRoom, unlockRoom };
export type { RoomDetails };
