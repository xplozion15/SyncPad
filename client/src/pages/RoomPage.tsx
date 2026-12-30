import type { RoomDetails, RoomDocument } from "../validation/responses";
import { unlockRoomSchema, validationMessage } from "../validation";
import type { FormEvent } from "react";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { RoomEditor } from "../components/RoomEditor";
import { authClient } from "../lib/auth-client";
import { getRoom, unlockRoom } from "../lib/rooms";

function CopyRoomId({ roomId }: { roomId: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");

  useEffect(() => {
    if (status !== "copied") return;
    const timer = window.setTimeout(() => setStatus("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function copyRoomId() {
    try {
      await navigator.clipboard.writeText(roomId);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copyRoomId}
        className="inline-flex shrink-0 items-center gap-2 rounded-md border border-(--border) px-3 py-2 text-sm font-medium hover:bg-(--border)"
      >
        {status === "copied" ? (
          <Check size={16} aria-hidden="true" />
        ) : (
          <Copy size={16} aria-hidden="true" />
        )}
        <span aria-live="polite">
          {status === "copied" ? "Copied!" : "Copy room ID"}
        </span>
      </button>
      {status === "manual" && (
        <label className="w-full text-sm">
          <span role="status">
            Clipboard unavailable. Copy the room ID manually.
          </span>
          <input
            readOnly
            value={roomId}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-2 w-full rounded-md border border-(--border) px-3 py-2"
          />
        </label>
      )}
    </>
  );
}

function RoomPage() {
  const { roomId = "" } = useParams();
  return <RoomView key={roomId} roomId={roomId} />;
}

function RoomView({ roomId }: { roomId: string }) {
  const { data: session, isPending } = authClient.useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [room, setRoom] = useState<RoomDetails>();
  const [unlocked, setUnlocked] = useState<RoomDocument>();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void getRoom(roomId)
      .then(setRoom)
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
    const parsed = unlockRoomSchema.safeParse({ password });
    if (!parsed.success) {
      setError(validationMessage(parsed.error));
      return;
    }
    if (!room) return;
    try {
      setUnlocked((await unlockRoom(room.id, parsed.data.password)).document);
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
  const document = room.protected ? unlocked : room.document;
  if (!document)
    return (
      <main className="mx-auto max-w-md p-8">
        <h1 className="text-2xl font-semibold">This room is protected</h1>
        <p className="mt-2 text-sm text-(--muted)">
          Sign in and enter the room password to continue.
        </p>
        <form noValidate className="mt-6 space-y-4" onSubmit={handleUnlock}>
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 wrap-anywhere text-3xl font-semibold">
          {room.title || "Untitled room"}
        </h1>
        <CopyRoomId key={room.id} roomId={room.id} />
      </div>
      <RoomEditor
        roomId={room.id}
        title={room.title}
        document={document}
        password={room.protected ? password : undefined}
      />
    </main>
  );
}

export { RoomPage };
