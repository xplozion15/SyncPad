import { createRoomSchema, validationMessage } from "../validation";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { authClient } from "../lib/auth-client";
import { createRoom, getRoom } from "../lib/rooms";
import { Mascot } from "../components/Mascot";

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
  const [joining, setJoining] = useState(false);
  const { data: session } = authClient.useSession();
  const navigate = useNavigate();

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsed = createRoomSchema.safeParse({
      title,
      password: isProtected ? password : undefined,
    });
    if (!parsed.success) {
      setError(validationMessage(parsed.error));
      return;
    }
    if (isProtected && !session) {
      navigate("/sign-in?returnTo=/");
      return;
    }
    setCreating(true);
    try {
      const room = await createRoom(parsed.data.title ?? "", parsed.data.password);
      navigate(room.path);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create room.");
    } finally {
      setCreating(false);
    }
  }

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setJoinError("");
    setJoining(true);
    try {
      const { id: roomId } = await getRoom(joinRoomId);
      navigate(`/room/${encodeURIComponent(roomId)}`);
    } catch (cause) {
      setJoinError(cause instanceof TypeError ? "Could not reach the server. Please try again." : cause instanceof Error ? cause.message : "Could not find the room.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <main className="px-5 font-mono text-(--fg)">
      <section
        className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl items-center gap-10 py-12 md:grid-cols-2 md:gap-16 md:py-16"
        id="home"
      >
        <div className="flex flex-col items-center text-center md:items-start md:text-left">
        <Mascot className="mb-5 w-28 sm:w-36" />
        <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
          SyncPad
        </h1>
        <p className="mt-5 text-sm leading-6 text-(--muted)">
          Create a room, share its link, and write together.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-(--muted) md:justify-start">
          <span>Real-time sync</span>
          <span>Up to 10 people</span>
          <span>No expiry</span>
        </div>
        </div>

        <div className="mx-auto w-full max-w-xl rounded-xl border border-(--border) bg-(--surface) p-5 text-left shadow-sm sm:p-7">
          <div className="mb-7 grid grid-cols-2 rounded-lg border border-(--border) p-1">
            <button
              className={`panel-tab rounded-md py-2 text-sm ${activePanel === "create" ? "bg-(--fg) text-(--bg)" : "text-(--muted)"}`}
              onClick={() => setActivePanel("create")}
              disabled={joining}
            >
              Create
            </button>
            <button
              className={`panel-tab rounded-md py-2 text-sm ${activePanel === "join" ? "bg-(--fg) text-(--bg)" : "text-(--muted)"}`}
              onClick={() => setActivePanel("join")}
              disabled={joining}
            >
              Join
            </button>
          </div>

          {activePanel === "create" ? (
            <form noValidate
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
                    placeholder="8–128 characters"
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
            <form noValidate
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
                  disabled={joining}
                  aria-invalid={Boolean(joinError)}
                  aria-describedby={joinError ? "join-error" : undefined}
                  onChange={(event) => {
                    setJoinRoomId(event.target.value);
                    setJoinError("");
                  }}
                  required
                />
              </div>
              {joinError && <p id="join-error" role="alert" className="text-sm text-red-600 dark:text-red-400">{joinError}</p>}
              <button
                className="w-full rounded-md bg-(--fg) py-3 text-sm font-medium text-(--bg)"
                type="submit"
                disabled={joining}
              >
                {joining ? "Checking room…" : "Join room"}
              </button>
            </form>
          )}
        </div>

      </section>
    </main>
  );
}

export { HomePage };
