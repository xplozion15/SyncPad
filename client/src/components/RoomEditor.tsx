import Link from "@tiptap/extension-link";
import StarterKit from "@tiptap/starter-kit";
import { EditorContent, useEditor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { useEffect, useRef } from "react";
import { saveDocument } from "../lib/rooms";

type RoomEditorProps = { roomId: string; document: JSONContent; password?: string };

function RoomEditor({ roomId, document, password }: RoomEditorProps) {
  const saveTimer = useRef<number | undefined>(undefined);
  const editor = useEditor({
    extensions: [StarterKit, Link.configure({ openOnClick: false })],
    content: document,
    editorProps: { attributes: { class: "room-editor-content" } },
    onUpdate: ({ editor: currentEditor }) => {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        void saveDocument(roomId, currentEditor.getJSON(), password).catch(() => undefined);
      }, 800);
    },
  });

  useEffect(() => () => window.clearTimeout(saveTimer.current), []);
  if (!editor) return null;

  const addLink = () => {
    const href = window.prompt("Paste a link");
    if (href) editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };
  const buttonClass = (active = false) => `rounded px-2 py-1 text-sm ${active ? "bg-(--fg) text-(--bg)" : "hover:bg-(--border)"}`;

  return (
    <section className="overflow-hidden rounded-xl border border-(--border) bg-(--surface) shadow-sm">
      <div className="flex flex-wrap gap-1 border-b border-(--border) p-2">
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
      </div>
      <EditorContent editor={editor} />
    </section>
  );
}

export { RoomEditor };
