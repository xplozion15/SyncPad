import { summarySchema, validationMessage, type Collaborator } from "../validation";
import type { Editor } from "@tiptap/react";
import { useEffect, useState } from "react";
import { Copy, Info, Sparkles, X } from "lucide-react";
import { getCollaborationToken, summarizeRoom } from "../lib/rooms";

type Props = {
  editor: Editor;
  roomId: string;
  identity: Collaborator;
  password: string | undefined;
  synced: boolean;
  onClose: () => void;
};

function SummaryPanel({ editor, roomId, identity, password, synced, onClose }: Props) {
  const [summary, setSummary] = useState("");
  const [snapshot, setSnapshot] = useState("");
  const [currentText, setCurrentText] = useState(() => editor.getText());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  useEffect(() => {
    const update = () => setCurrentText(editor.getText());
    editor.on("update", update);
    return () => { editor.off("update", update); };
  }, [editor]);

  async function generate() {
    const parsed = summarySchema.safeParse({ text: editor.getText() });
    if (!parsed.success) {
      setError(validationMessage(parsed.error));
      return;
    }
    const { text } = parsed.data;
    setLoading(true);
    setError("");
    setCopied(false);
    try {
      const { token } = await getCollaborationToken(roomId, identity, password);
      const result = await summarizeRoom(roomId, text, token);
      setSummary(result.summary);
      setSnapshot(text);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate a summary.");
    } finally {
      setLoading(false);
    }
  }

  async function copySummary() {
    try { await navigator.clipboard.writeText(summary); setCopied(true); }
    catch { setError("Could not copy the summary. Select the text to copy it instead."); }
  }

  return (
    <aside aria-label="AI summary" className="summary-panel fixed bottom-36 right-4 z-30 flex max-h-[min(calc(100dvh-10rem),36rem)] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-y-auto rounded-xl border border-(--border) bg-(--surface) p-5 shadow-xl sm:right-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h2 className="flex items-center gap-2 font-semibold"><Sparkles size={17} aria-hidden="true" /> AI summary</h2>
          <button type="button" className="privacy-info rounded p-1 text-(--muted)" aria-label="About AI privacy" aria-controls="ai-privacy" aria-expanded={showPrivacy} onClick={() => setShowPrivacy((shown) => !shown)}><Info size={16} aria-hidden="true" /></button>
        </div>
        <button type="button" onClick={onClose} className="rounded p-1.5 text-(--muted)" aria-label="Close summary"><X size={18} /></button>
      </div>
      <div id="ai-privacy" className={`privacy-tooltip mt-3 rounded-md border border-(--border) bg-(--bg) p-3 text-xs leading-5 text-(--fg) ${showPrivacy ? "is-open" : ""}`}>
        Your document text is sent to Google Gemini. Google may use free-tier content to improve its products, and human reviewers may review it. Don’t submit sensitive, confidential, or personal information.
      </div>
      <p className="mt-3 text-sm leading-6 text-(--muted)">Get a quick summary of the current document.</p>
      {!synced && <p className="mt-3 text-sm text-(--muted)" role="status">Connect and sync before generating a summary.</p>}
      {summary && <div className="mt-4 rounded-md border border-(--border) bg-(--bg) p-4"><p className="whitespace-pre-wrap text-sm leading-6">{summary}</p>{snapshot !== currentText && <p className="mt-3 text-xs text-(--muted)">The document has changed since this summary was generated.</p>}</div>}
      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="rounded-md bg-(--fg) px-4 py-2 text-sm text-(--bg) disabled:opacity-50" disabled={loading || !synced} onClick={generate}>{loading ? "Summarizing…" : summary ? "Regenerate summary" : "Send to Google and summarize"}</button>
        {summary && <button type="button" className="inline-flex items-center gap-2 rounded-md border border-(--border) px-4 py-2 text-sm" onClick={copySummary}><Copy size={15} aria-hidden="true" />{copied ? "Copied" : "Copy"}</button>}
      </div>
      <p className="mt-3 text-xs text-(--muted)">This summary is only shown to you and is not added to the document.</p>
    </aside>
  );
}

export { SummaryPanel };
