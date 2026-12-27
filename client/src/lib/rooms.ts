const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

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
    } | null;
    throw new Error(body?.message || "Something went wrong.");
  }
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}

function getRoom(roomId: string) {
  return roomRequest<RoomDetails>(`/api/rooms/${encodeURIComponent(roomId)}`);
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

function getCollaborationToken(roomId: string, identity: { name: string; color: string }, password?: string) {
  return roomRequest<{ token: string }>(`/api/rooms/${roomId}/collaboration-token`, {
    method: "POST",
    body: JSON.stringify({ identity, password }),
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
