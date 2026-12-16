import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { authClient } from "../lib/auth-client";
import { createRoom } from "../lib/rooms";

type ActivePanel = "create" | "join";

function HomePage() {
  const [activePanel, setActivePanel] = useState<ActivePanel>("create");
  const [isProtected, setIsProtected] = useState(false);
  const [title, setTitle] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [joinRoomId, setJoinRoomId] = useState("");
  const [joinError, setJoinError] = useState("");
  const [creating, setCreating] = useState(false);
  const { data: session } = authClient.useSession();
  const navigate = useNavigate();

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (isProtected && !session) {
      navigate("/sign-in?returnTo=/");
      return;
    }
    setCreating(true);
    try {
      const room = await createRoom(title, isProtected ? password : undefined);
      navigate(room.path);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create room.");
    } finally {
      setCreating(false);
    }
  }

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const roomId = joinRoomId.trim();
    if (!roomId) {
      setJoinError("Enter a room ID.");
      return;
    }
    navigate(`/room/${encodeURIComponent(roomId)}`);
  }

  return (
    <main className="min-h-screen bg-(--bg) px-5 font-mono text-(--fg)">
      <section
        className="mx-auto flex max-w-xl flex-col items-center py-24 text-center"
        id="home"
      >
        <p className="mb-4 text-xs uppercase tracking-[0.2em] text-(--muted)">
          Real-time shared clipboard
        </p>
        <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
          SyncPad
        </h1>
        <p className="mt-5 text-sm leading-6 text-(--muted)">
          Create a room, share its link, and write together.
        </p>

        <div className="mt-12 w-full rounded-xl border border-(--border) bg-(--surface) p-5 text-left shadow-sm sm:p-7">
          <div className="mb-7 grid grid-cols-2 rounded-lg border border-(--border) p-1">
            <button
              className={`rounded-md py-2 text-sm ${activePanel === "create" ? "bg-(--fg) text-(--bg)" : "text-(--muted) hover:text-(--fg)"}`}
              onClick={() => setActivePanel("create")}
            >
              Create
            </button>
            <button
              className={`rounded-md py-2 text-sm ${activePanel === "join" ? "bg-(--fg) text-(--bg)" : "text-(--muted) hover:text-(--fg)"}`}
              onClick={() => setActivePanel("join")}
            >
              Join
            </button>
          </div>

          {activePanel === "create" ? (
            <form
              onSubmit={handleCreate}
              className="space-y-5"
            >
              <div>
                <label
                  className="mb-2 block text-sm font-medium"
                  htmlFor="room-name"
                >
                  Room name{" "}
                  <span className="font-normal text-(--muted)">
                    (optional)
                  </span>
                </label>
                <input
                  id="room-name"
                  className="w-full rounded-md border border-(--border) bg-(--bg) px-3 py-2.5 text-sm outline-none placeholder:text-(--muted) focus:border-(--fg)"
                  placeholder="Sprint notes"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <label className="flex cursor-pointer items-start gap-3 rounded-md border border-(--border) p-3">
                <input
                  className="mt-0.5 size-4 accent-(--fg)"
                  type="checkbox"
                  checked={isProtected}
                  onChange={(event) => {
                    setIsProtected(event.target.checked);
                    setError("");
                  }}
                />
                <span className="text-sm">
                  Password protect this room
                  <span className="mt-1 block text-xs leading-5 text-(--muted)">
                    Protected rooms require sign-in to join.
                  </span>
                </span>
              </label>
              {isProtected && (
                <div>
                  <label
                    className="mb-2 block text-sm font-medium"
                    htmlFor="room-password"
                  >
                    Password
                  </label>
                  <input
                    id="room-password"
                    className="w-full rounded-md border border-(--border) bg-(--bg) px-3 py-2.5 text-sm outline-none placeholder:text-(--muted) focus:border-(--fg)"
                    type="password"
                    placeholder="Choose a password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required={isProtected}
                  />
                </div>
              )}
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <button
                className="w-full rounded-md bg-(--fg) py-3 text-sm font-medium text-(--bg)"
                type="submit"
                disabled={creating}
              >
                {creating ? "Creating room…" : "Create room"}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleJoin}
              className="space-y-5"
            >
              <div>
                <label
                  className="mb-2 block text-sm font-medium"
                  htmlFor="room-url"
                >
                  Room ID
                </label>
                <input
                  id="room-url"
                  className="w-full rounded-md border border-(--border) bg-(--bg) px-3 py-2.5 text-sm outline-none placeholder:text-(--muted) focus:border-(--fg)"
                  type="text"
                  placeholder="019b1234-5678-7abc-8def-0123456789ab"
                  value={joinRoomId}
                  onChange={(event) => {
                    setJoinRoomId(event.target.value);
                    setJoinError("");
                  }}
                  required
                />
              </div>
              {joinError && <p role="alert" className="text-sm text-red-600">{joinError}</p>}
              <button
                className="w-full rounded-md bg-(--fg) py-3 text-sm font-medium text-(--bg)"
                type="submit"
              >
                Join room
              </button>
            </form>
          )}
        </div>

        <div
          className="mt-9 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-(--muted)"
          id="how-it-works"
        >
          <span>Real-time sync</span>
          <span>Up to 10 people</span>
          <span>No expiry</span>
        </div>
      </section>
    </main>
  );
}

export { HomePage };
