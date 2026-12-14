"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import { Bold, Heading2, ImagePlus, Italic, Link2, List, ListOrdered, Redo2, Underline, Undo2, Upload } from "lucide-react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TiptapImage from "@tiptap/extension-image";
import { adminPath } from "@/lib/admin-path";
import { articleAttachmentId, articleAttachmentIds, articleAttachmentPath, articleImageMaxBytes, articleImageUrl,
  maxArticleUploads, readArticleDocument } from "@/lib/article-document";
import { OperationField, OperationFieldError } from "./operation-field-error";

const EditorImage = TiptapImage.extend({
  addAttributes() {
    return { ...this.parent?.(), previewSrc: { default: null, rendered: false } };
  },
  renderHTML({ node, HTMLAttributes }) {
    const src = HTMLAttributes.src;
    return ["img", { ...HTMLAttributes, src: node.attrs.previewSrc || (articleAttachmentId(src) ? adminPath + src : src) }];
  },
});

const extensions = [StarterKit.configure({ code: false, codeBlock: false, dropcursor: false,
  horizontalRule: false, link: false, heading: { levels: [2, 3] } }), EditorImage];
const imageTypes = "image/jpeg,image/png,image/webp";

export default function ArticleEditor({ body = "", cover = "", coverAlt = "", titleField, categories }: {
  body?: string; cover?: string; coverAlt?: string; titleField: ReactNode; categories?: ReactNode;
}) {
  const id = useId();
  const [content, setContent] = useState(() => JSON.stringify(readArticleDocument(body)));
  const [imageOpen, setImageOpen] = useState(false);
  const [imageSource, setImageSource] = useState<"file" | "link">("file");
  const [inlineFile, setInlineFile] = useState<File | undefined>();
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageError, setImageError] = useState("");
  const [removeCover, setRemoveCover] = useState(false);
  const [hasFile, setHasFile] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploads = useRef(new Map<string, { file: File; previewSrc: string }>());
  useEffect(() => {
    const pending = uploads.current;
    return () => {
      for (const { previewSrc } of pending.values()) URL.revokeObjectURL(previewSrc);
      pending.clear();
    };
  }, []);
  const editor = useEditor({
    extensions, content: readArticleDocument(body), immediatelyRender: false,
    editorProps: { attributes: { role: "textbox", "aria-labelledby": id, "aria-multiline": "true" } },
    onUpdate: ({ editor: instance }) => {
      const doc = instance.getJSON();
      setContent(JSON.stringify(doc));
      if (!fileInput.current) return;
      const transfer = new DataTransfer();
      for (const id of new Set(articleAttachmentIds(doc))) {
        const upload = uploads.current.get(id);
        if (upload) transfer.items.add(upload.file);
      }
      fileInput.current.files = transfer.files;
    },
  });
  const active = useEditorState({ editor, selector: ({ editor: instance }) => ({
    bold: instance?.isActive("bold"), italic: instance?.isActive("italic"), underline: instance?.isActive("underline"),
    heading: instance?.isActive("heading", { level: 2 }), bullets: instance?.isActive("bulletList"),
    numbers: instance?.isActive("orderedList"), undo: instance?.can().undo(), redo: instance?.can().redo(),
  }) });

  function addImage() {
    if (!editor) return;
    const alt = imageAlt.trim();
    if (!alt) { setImageError("Nhập mô tả ảnh."); return; }

    let attrs: { src: string; alt: string; previewSrc?: string };
    if (imageSource === "link") {
      const src = articleImageUrl(imageUrl.trim());
      if (!src) { setImageError("Nhập liên kết HTTPS hợp lệ."); return; }
      attrs = { src, alt };
    } else {
      if (!inlineFile || !imageTypes.split(",").includes(inlineFile.type) || !inlineFile.size || inlineFile.size > articleImageMaxBytes) {
        setImageError("Chọn tệp JPG, PNG hoặc WebP tối đa 750 KB.");
        return;
      }
      if (new Set(articleAttachmentIds(editor.getJSON())).size >= maxArticleUploads) {
        setImageError(`Mỗi bài viết tải tối đa ${maxArticleUploads} ảnh từ máy.`);
        return;
      }
      const uploadId = crypto.randomUUID();
      const previewSrc = URL.createObjectURL(inlineFile);
      uploads.current.set(uploadId, { file: new File([inlineFile], uploadId, { type: inlineFile.type }), previewSrc });
      attrs = { src: articleAttachmentPath + uploadId, alt, previewSrc };
    }
    editor.chain().focus().setImage(attrs).run();
    setInlineFile(undefined);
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
    <input ref={fileInput} type="file" name="bodyImages" hidden multiple />
    <div className="article-compose">
      <div className="article-compose-main">
        <div className="article-compose-card article-title-card">{titleField}</div>
        <div className="article-compose-card ops-field">
          <div className="article-content-heading">
            <strong id={id}>Nội dung bài viết</strong>
            <p className="supporting">Soạn nội dung và định dạng bài viết.</p>
          </div>
          <div className="article-editor-shell">
            <div className="article-editor-tools" role="group" aria-label="Định dạng văn bản">
              <button type="button" aria-label="In đậm" title="In đậm" aria-pressed={Boolean(active?.bold)} disabled={!editor} onClick={() => editor?.chain().focus().toggleBold().run()}><Bold size={17} /></button>
              <button type="button" aria-label="In nghiêng" title="In nghiêng" aria-pressed={Boolean(active?.italic)} disabled={!editor} onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic size={17} /></button>
              <button type="button" aria-label="Gạch chân" title="Gạch chân" aria-pressed={Boolean(active?.underline)} disabled={!editor} onClick={() => editor?.chain().focus().toggleUnderline().run()}><Underline size={17} /></button>
              <button type="button" aria-label="Tiêu đề mục" title="Tiêu đề mục" aria-pressed={Boolean(active?.heading)} disabled={!editor} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={17} /></button>
              <button type="button" aria-label="Danh sách dấu đầu dòng" title="Danh sách dấu đầu dòng" aria-pressed={Boolean(active?.bullets)} disabled={!editor} onClick={() => editor?.chain().focus().toggleBulletList().run()}><List size={17} /></button>
              <button type="button" aria-label="Danh sách đánh số" title="Danh sách đánh số" aria-pressed={Boolean(active?.numbers)} disabled={!editor} onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered size={17} /></button>
              <button type="button" aria-label="Chèn ảnh" title="Chèn ảnh" aria-expanded={imageOpen} aria-controls={id + "-image"}
                disabled={!editor} onClick={() => setImageOpen(value => !value)}><ImagePlus size={17} /></button>
              <button type="button" aria-label="Hoàn tác" title="Hoàn tác" disabled={!active?.undo} onClick={() => editor?.chain().focus().undo().run()}><Undo2 size={17} /></button>
              <button type="button" aria-label="Làm lại" title="Làm lại" disabled={!active?.redo} onClick={() => editor?.chain().focus().redo().run()}><Redo2 size={17} /></button>
            </div>
            {imageOpen && <div className="article-editor-image" id={id + "-image"}>
              <div className="article-image-sources" role="group" aria-label="Nguồn ảnh">
                <button type="button" aria-pressed={imageSource === "file"} onClick={() => { setImageSource("file"); setImageError(""); }}>
                  <Upload size={15} aria-hidden="true" /> Từ máy
                </button>
                <button type="button" aria-pressed={imageSource === "link"} onClick={() => { setImageSource("link"); setInlineFile(undefined); setImageError(""); }}>
                  <Link2 size={15} aria-hidden="true" /> Liên kết HTTPS
                </button>
              </div>
              <div className="article-image-fields">
                {imageSource === "file" ? <div className="ops-field">
                  <label htmlFor={id + "-image-file"}>Tệp ảnh</label>
                  <input id={id + "-image-file"} type="file" accept={imageTypes} aria-describedby={id + "-image-hint"}
                    onChange={event => {
                      setInlineFile(event.target.files?.[0]);
                      setImageError("");
                    }} />
                  <small id={id + "-image-hint"}>JPG, PNG hoặc WebP. Tối đa 750 KB mỗi ảnh, {maxArticleUploads} ảnh tải lên mỗi bài.</small>
                </div> : <label className="ops-field">Liên kết HTTPS của ảnh
                  <input type="text" inputMode="url" maxLength={1000} value={imageUrl} onKeyDown={insertImageOnEnter}
                    onChange={event => { setImageUrl(event.target.value); setImageError(""); }} />
                </label>}
                <label className="ops-field">Mô tả ảnh<input maxLength={160} value={imageAlt} onKeyDown={insertImageOnEnter}
                  onChange={event => { setImageAlt(event.target.value); setImageError(""); }} /></label>
              </div>
              <button className="festival-button outlined admin-button-refined article-insert-image" type="button" onClick={addImage}>
                <ImagePlus size={16} aria-hidden="true" /> Chèn vào bài
              </button>
              {imageError && <p role="alert" className="form-error">{imageError}</p>}
            </div>}
            <EditorContent className="article-body article-editor-content" editor={editor} />
          </div>
          <OperationFieldError name="body" />
        </div>
      </div>
      <div className="article-compose-sidebar">
        <fieldset className="ops-cover">
          <legend>Ảnh đại diện (thumbnail)</legend>
          {cover && !removeCover && <Image className="article-cover-preview" src={cover} alt={coverAlt} width={240} height={135} unoptimized />}
          {cover && <label className="check-option"><input type="checkbox" name="removeCover" checked={removeCover}
            onChange={event => { setRemoveCover(event.target.checked); setHasFile(false); }} /> Bỏ ảnh bìa</label>}
          <OperationFieldError name="removeCover" />
          {!removeCover && <>
            <OperationField required={false} className="article-cover-file-field">
              <span className="article-cover-dropzone"><ImagePlus size={21} aria-hidden="true" />
                <strong>Chọn ảnh đại diện</strong><small>JPG, PNG hoặc WebP · Tối đa 750 KB</small>
              </span>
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
        {categories}
      </div>
    </div>
  </>;
}
