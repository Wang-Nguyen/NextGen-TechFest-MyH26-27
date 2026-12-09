"use client";

import { useId, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { Bold, Heading2, ImagePlus, Italic, List, ListOrdered, Redo2, Underline, Undo2 } from "lucide-react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TiptapImage from "@tiptap/extension-image";
import { articleImageUrl, readArticleDocument } from "@/lib/article-document";
import { OperationField, OperationFieldError } from "./operation-field-error";

const extensions = [StarterKit.configure({ code: false, codeBlock: false, dropcursor: false,
  horizontalRule: false, link: false, heading: { levels: [2, 3] } }), TiptapImage];

export default function ArticleEditor({ body = "", cover = "", coverAlt = "" }: { body?: string; cover?: string; coverAlt?: string }) {
  const id = useId();
  const [content, setContent] = useState(() => JSON.stringify(readArticleDocument(body)));
  const [imageOpen, setImageOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageError, setImageError] = useState("");
  const [removeCover, setRemoveCover] = useState(false);
  const [hasFile, setHasFile] = useState(false);
  const editor = useEditor({
    extensions, content: readArticleDocument(body), immediatelyRender: false,
    editorProps: { attributes: { role: "textbox", "aria-labelledby": id, "aria-multiline": "true" } },
    onUpdate: ({ editor: instance }) => setContent(JSON.stringify(instance.getJSON())),
  });
  const active = useEditorState({ editor, selector: ({ editor: instance }) => ({
    bold: instance?.isActive("bold"), italic: instance?.isActive("italic"), underline: instance?.isActive("underline"),
    heading: instance?.isActive("heading", { level: 2 }), bullets: instance?.isActive("bulletList"),
    numbers: instance?.isActive("orderedList"), undo: instance?.can().undo(), redo: instance?.can().redo(),
  }) });

  function addImage() {
    const src = articleImageUrl(imageUrl.trim());
    const alt = imageAlt.trim();
    if (!src || !alt) { setImageError("Nhập liên kết HTTPS và mô tả ảnh."); return; }
    editor?.chain().focus().setImage({ src, alt }).run();
    setImageUrl(""); setImageAlt(""); setImageError(""); setImageOpen(false);
  }

  function insertImageOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addImage();
  }

  return <>
    <input type="hidden" name="bodyFormat" value="rich" />
    <input type="hidden" name="body" value={content} />
    <div className="ops-field">
      <span id={id}>Nội dung bài viết</span>
      <div className="article-editor-shell">
        <div className="article-editor-tools" role="group" aria-label="Định dạng văn bản">
          <button type="button" aria-label="In đậm" title="In đậm" aria-pressed={Boolean(active?.bold)} disabled={!editor} onClick={() => editor?.chain().focus().toggleBold().run()}><Bold size={17} /></button>
          <button type="button" aria-label="In nghiêng" title="In nghiêng" aria-pressed={Boolean(active?.italic)} disabled={!editor} onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic size={17} /></button>
          <button type="button" aria-label="Gạch chân" title="Gạch chân" aria-pressed={Boolean(active?.underline)} disabled={!editor} onClick={() => editor?.chain().focus().toggleUnderline().run()}><Underline size={17} /></button>
          <button type="button" aria-label="Tiêu đề mục" title="Tiêu đề mục" aria-pressed={Boolean(active?.heading)} disabled={!editor} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={17} /></button>
          <button type="button" aria-label="Danh sách dấu đầu dòng" title="Danh sách dấu đầu dòng" aria-pressed={Boolean(active?.bullets)} disabled={!editor} onClick={() => editor?.chain().focus().toggleBulletList().run()}><List size={17} /></button>
          <button type="button" aria-label="Danh sách đánh số" title="Danh sách đánh số" aria-pressed={Boolean(active?.numbers)} disabled={!editor} onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered size={17} /></button>
          <button type="button" aria-label="Chèn ảnh bằng liên kết" title="Chèn ảnh bằng liên kết" aria-expanded={imageOpen} disabled={!editor} onClick={() => setImageOpen(value => !value)}><ImagePlus size={17} /></button>
          <button type="button" aria-label="Hoàn tác" title="Hoàn tác" disabled={!active?.undo} onClick={() => editor?.chain().focus().undo().run()}><Undo2 size={17} /></button>
          <button type="button" aria-label="Làm lại" title="Làm lại" disabled={!active?.redo} onClick={() => editor?.chain().focus().redo().run()}><Redo2 size={17} /></button>
        </div>
        {imageOpen && <div className="article-editor-image">
          <label className="ops-field">Liên kết HTTPS của ảnh<input type="url" maxLength={1000} value={imageUrl} onKeyDown={insertImageOnEnter} onChange={event => setImageUrl(event.target.value)} /></label>
          <label className="ops-field">Mô tả ảnh<input maxLength={160} value={imageAlt} onKeyDown={insertImageOnEnter} onChange={event => setImageAlt(event.target.value)} /></label>
          <button className="festival-button outlined" type="button" onClick={addImage}>Chèn ảnh</button>
          {imageError && <p role="alert" className="form-error">{imageError}</p>}
        </div>}
        <EditorContent className="article-body article-editor-content" editor={editor} />
      </div>
      <OperationFieldError name="body" />
    </div>
    <fieldset className="ops-cover">
      <legend>Ảnh bìa</legend>
      {cover && !removeCover && <Image className="article-cover-preview" src={cover} alt={coverAlt} width={240} height={135} unoptimized />}
      {cover && <label className="check-option"><input type="checkbox" name="removeCover" checked={removeCover}
        onChange={event => { setRemoveCover(event.target.checked); setHasFile(false); }} /> Bỏ ảnh bìa</label>}
      <OperationFieldError name="removeCover" />
      {!removeCover && <>
        <OperationField required={false}><span>Tải ảnh JPG, PNG hoặc WebP (tối đa 750 KB)</span>
          <input type="file" name={hasFile ? "coverFile" : undefined} accept="image/jpeg,image/png,image/webp" onChange={event => {
            const file = event.target.files?.[0];
            event.target.setCustomValidity(file && (file.size === 0 || file.size > 750_000) ? "Chọn tệp ảnh từ 1 byte đến 750 KB." : "");
            setHasFile(Boolean(file));
          }} /><OperationFieldError name="coverFile" />
        </OperationField>
        <OperationField required={Boolean(cover || hasFile)}><span>Mô tả ảnh bìa</span>
          <input name="coverAlt" defaultValue={coverAlt} maxLength={160} required={Boolean(cover || hasFile)} /><OperationFieldError name="coverAlt" />
        </OperationField>
      </>}
    </fieldset>
  </>;
}
