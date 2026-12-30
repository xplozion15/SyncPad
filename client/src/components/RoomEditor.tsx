import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Link from "@tiptap/extension-link";
import StarterKit from "@tiptap/starter-kit";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { Download, MessageCircle } from "lucide-react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Collaborator } from "../validation";
import type { RoomDocument } from "../validation/responses";
import type { Content } from "pdfmake/interfaces";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Y from "yjs";
import { getCollaborationToken, RetryLater } from "../lib/rooms";
import { SummaryPanel } from "./SummaryPanel";

type RoomEditorProps = {
  roomId: string;
  title: string | null;
  document: RoomDocument;
  password: string | undefined;
  userName?: string;
};

const cursorColors = ["#e11d48", "#c026d3", "#7c3aed", "#2563eb", "#0891b2", "#059669", "#65a30d", "#d97706", "#ea580c", "#dc2626"];

type ConnectionState =
  | { status: "connecting" | "syncing" | "live" }
  | { status: "waiting"; seconds: number; limited: boolean }
  | { status: "error"; message: string };

function connectionLabel(state: ConnectionState) {
  switch (state.status) {
    case "connecting": return "Connecting…";
    case "syncing": return "Syncing…";
    case "live": return "Live";
    case "error": return state.message;
    case "waiting":
      return `${state.limited ? "Rate limited" : "Service unavailable"}. Reconnecting in ${state.seconds}s`;
  }
}

function websocketUrl() {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
  if (import.meta.env.VITE_HOCUSPOCUS_URL) return import.meta.env.VITE_HOCUSPOCUS_URL;
  return `${apiUrl.replace(/^http/, "ws")}/collaboration`;
}

function anonymousIdentity(): Collaborator {
  const number = Math.floor(Math.random() * 9_000 + 1_000);
  return {
    name: `Guest ${number}`,
    color: cursorColors[Math.floor(Math.random() * cursorColors.length)] ?? "#2563eb",
  };
}

function RoomEditor({ roomId, title, document, password, userName }: RoomEditorProps) {
  const passwordRef = useRef(password);
  const [connectionState, setConnectionState] = useState<ConnectionState>({status: "connecting"});
  const synced = connectionState.status === "live";
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const identity = useMemo(
    () => ({ ...anonymousIdentity(), ...(userName ? { name: userName } : {}) }),
    [roomId, userName],
  );
  const ydoc = useMemo(() => new Y.Doc(), [roomId]);
  const provider = useMemo(() => {
    let timer: number | undefined;
    let destroyed = false;
    function transition(state: ConnectionState) {
      if (!destroyed && timer === undefined) setConnectionState(state);
    }
    function pause(seconds: number, limited: boolean) {
      if (destroyed) return;
      connection.disconnect();
      window.clearInterval(timer);
      const until = Date.now() + seconds * 1000;
      function tick() {
        const left = Math.ceil((until - Date.now()) / 1000);
        if (left > 0) {
          setConnectionState({status: "waiting", seconds: left, limited});
          return;
        }
        window.clearInterval(timer);
        timer = undefined;
        transition({status: "connecting"});
        void connection.connect();
      }
      timer = window.setInterval(tick, 1000);
      tick();
    }
    const connection = new HocuspocusProvider({
        url: websocketUrl(),
        name: roomId,
        document: ydoc,
        token: async () => {
          try {
            return (await getCollaborationToken(roomId, identity, passwordRef.current)).token;
          } catch (error) {
            if (error instanceof RetryLater) pause(error.seconds, error.limited);
            throw error;
          }
        },
        onDisconnect: ({ event }) => {
          if (event.code === 4429 || event.code === 1013) {
            pause(Number(event.reason) || 5, event.code === 4429);
          } else if (event.code === 1009) {
            connection.disconnect();
            transition({status: "error", message: "Update too large to sync. Copy your edits before leaving."});
          }
        },
        onDestroy: () => {
          destroyed = true;
          window.clearInterval(timer);
        },
        onStatus: ({ status }) => transition({status: status === "connected" ? "syncing" : "connecting"}),
        onSynced: ({ state }) => transition({status: state ? "live" : "syncing"}),
        onAuthenticationFailed: ({ reason }) => transition({status: "error", message: `Connection rejected: ${reason}`}),
        onAwarenessChange: ({ states }) => {
          const people = states
            .map((state) => state.user)
            .filter((user): user is Collaborator => Boolean(user) && typeof user.name === "string" && typeof user.color === "string");
          setCollaborators(people.slice(0, 10));
        },
      });
    return connection;
  }, [identity, roomId, ydoc]);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ undoRedo: false }),
      Link.configure({ openOnClick: false }),
      Collaboration.configure({ document: ydoc }),
      CollaborationCaret.configure({ provider, user: identity }),
    ],
    editorProps: { attributes: { class: "room-editor-content" } },
  });

  useEffect(() => {
    passwordRef.current = password;
  }, [password]);

  useEffect(() => () => provider.destroy(), [provider]);

  useEffect(() => {
    if (!editor || !synced || !editor.isEmpty) return;
    // This imports content made before collaboration into a new, empty Yjs doc.
    editor.commands.setContent(document);
  }, [document, editor, synced]);

  if (!editor) return null;

  const addLink = () => {
    const href = window.prompt("Paste a link");
    if (href) editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };
  const downloadPdf = async () => {
    setExporting(true);
    setExportError("");
    try {
      const [pdfModule, fontModule, htmlModule] = await Promise.all([
        import("pdfmake/build/pdfmake"),
        import("pdfmake/build/vfs_fonts"),
        import("html-to-pdfmake"),
      ]);
      const pdfMake = pdfModule.default;
      pdfMake.addVirtualFileSystem(fontModule.default);
      const content = htmlModule.default(editor.getHTML()) as Content;
      const filename = Array.from(title?.trim() || "Untitled room", (character) =>
        character.charCodeAt(0) < 32 || /[<>:"/\\|?*]/.test(character) ? "_" : character,
      ).join("").slice(0, 100);
      await pdfMake.createPdf({ content, pageMargins: [48, 48, 48, 48] }).download(`${filename}.pdf`);
    } catch (error) {
      console.error("PDF export failed:", error);
      setExportError("Could not download the PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  };
  const buttonClass = (active = false) => `rounded px-2 py-1 text-sm ${active ? "bg-(--fg) text-(--bg)" : "hover:bg-(--border)"}`;

  return (
    <section className="overflow-hidden rounded-xl border border-(--border) bg-(--surface) shadow-sm">
      <div className="flex flex-wrap items-center gap-1 border-b border-(--border) p-2">
        <button className={buttonClass(editor.isActive("paragraph"))} onClick={() => editor.chain().focus().setParagraph().run()} type="button">P</button>
        <button className={buttonClass(editor.isActive("heading", { level: 1 }))} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} type="button">H1</button>
        <button className={buttonClass(editor.isActive("heading", { level: 2 }))} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} type="button">H2</button>
        <button className={buttonClass(editor.isActive("bold"))} onClick={() => editor.chain().focus().toggleBold().run()} type="button"><strong>B</strong></button>
        <button className={buttonClass(editor.isActive("italic"))} onClick={() => editor.chain().focus().toggleItalic().run()} type="button"><em>I</em></button>
        <button className={buttonClass(editor.isActive("bulletList"))} onClick={() => editor.chain().focus().toggleBulletList().run()} type="button">• List</button>
        <button className={buttonClass(editor.isActive("orderedList"))} onClick={() => editor.chain().focus().toggleOrderedList().run()} type="button">1. List</button>
        <button className={buttonClass(editor.isActive("link"))} onClick={addLink} type="button">Link</button>
        <button className={buttonClass()} disabled={!editor.can().chain().focus().undo().run()} onClick={() => editor.chain().focus().undo().run()} type="button">Undo</button>
        <button className={buttonClass()} disabled={!editor.can().chain().focus().redo().run()} onClick={() => editor.chain().focus().redo().run()} type="button">Redo</button>
        <div className="ml-auto flex items-center gap-2 px-2">
          {collaborators.length > 0 && <div className="flex -space-x-1.5" aria-label={`${collaborators.length} active collaborators`}>
            {collaborators.map((collaborator, index) => <span key={`${collaborator.name}-${index}`} className="h-5 w-5 rounded-full border-2 border-(--surface)" style={{ backgroundColor: collaborator.color }} title={collaborator.name} />)}
          </div>}
          <span className="text-xs text-(--muted)" role="status">{connectionLabel(connectionState)}</span>
        </div>
      </div>
      {exportError && <p role="alert" className="px-4 pt-3 text-sm text-red-600 dark:text-red-400">{exportError}</p>}
      <EditorContent editor={editor} />
      {summaryOpen && <SummaryPanel editor={editor} roomId={roomId} identity={identity} password={password} synced={synced} onClose={() => setSummaryOpen(false)} />}
      <div className="fixed bottom-5 right-4 z-30 flex flex-col items-end gap-2 sm:right-6">
        <button type="button" className="inline-flex h-12 w-40 items-center justify-center gap-2 rounded-full bg-(--fg) px-4 text-sm font-medium text-(--bg) shadow-lg disabled:opacity-50" disabled={exporting} onClick={downloadPdf}><Download size={18} aria-hidden="true" />{exporting ? "Preparing…" : "Download PDF"}</button>
        <button type="button" className="inline-flex h-12 w-40 items-center justify-center gap-2 rounded-full bg-(--fg) px-4 text-sm font-medium text-(--bg) shadow-lg" onClick={() => setSummaryOpen((open) => !open)} aria-expanded={summaryOpen} aria-label={summaryOpen ? "Close AI summary" : "Open AI summary"}><MessageCircle size={18} aria-hidden="true" />AI summary</button>
      </div>
    </section>
  );
}

export { RoomEditor };
