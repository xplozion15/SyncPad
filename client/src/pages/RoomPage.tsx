import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { RoomEditor } from "../components/RoomEditor";
import { authClient } from "../lib/auth-client";
import { getRoom, unlockRoom, type RoomDetails } from "../lib/rooms";

function RoomPage() {
  const { roomId = "" } = useParams();
  const { data: session, isPending } = authClient.useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [room, setRoom] = useState<RoomDetails>();
  const [document, setDocument] = useState<Record<string, unknown>>();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void getRoom(roomId)
      .then((data) => {
        setRoom(data);
        if (data.document) setDocument(data.document);
      })
      .catch((cause: Error) => setError(cause.message));
  }, [roomId]);
  useEffect(() => {
    if (room?.protected && !isPending && !session)
      navigate(`/sign-in?returnTo=${encodeURIComponent(location.pathname)}`, {
        replace: true,
      });
  }, [room?.protected, isPending, session, navigate, location.pathname]);

  async function handleUnlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      setDocument((await unlockRoom(roomId, password)).document);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open room.");
    }
  }
  if (error && !room)
    return (
      <main className="mx-auto max-w-xl p-8">
        <p role="alert">{error}</p>
      </main>
    );
  if (!room) return <main className="mx-auto max-w-xl p-8">Loading room…</main>;
  if (room.protected && !document)
    return (
      <main className="mx-auto max-w-md p-8">
        <h1 className="text-2xl font-semibold">This room is protected</h1>
        <p className="mt-2 text-sm text-(--muted)">
          Sign in and enter the room password to continue.
        </p>
        <form className="mt-6 space-y-4" onSubmit={handleUnlock}>
          <input
            className="w-full rounded-md border border-(--border) bg-(--bg) px-3 py-2.5"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Room password"
            required
            autoFocus
          />
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <button
            className="w-full rounded-md bg-(--fg) py-2.5 text-(--bg)"
            type="submit"
          >
            Open room
          </button>
        </form>
      </main>
    );
  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="mb-6 text-3xl font-semibold">
        {room.title || "Untitled room"}
      </h1>
      <RoomEditor
        roomId={roomId}
        title={room.title}
        document={document!}
        password={room.protected ? password : undefined}
      />
    </main>
  );
}

export { RoomPage };
