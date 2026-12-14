"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, CalendarDays, ClipboardCheck, Eye, File as DocumentIcon, FileText, Heading2, House, ImagePlus, Italic, Link2, List, ListOrdered, Redo2, RefreshCw, Strikethrough, Underline, Undo2, Upload, Video, X } from "lucide-react";
import { EditorContent, Extension, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TiptapImage from "@tiptap/extension-image";
import { adminPath } from "@/lib/admin-path";
import { articleAttachmentId, articleAttachmentIds, articleAttachmentPath, articleImageMaxBytes, articleImageUrl,
  isArticleTextAlignment, maxArticleUploads, readArticleDocument } from "@/lib/article-document";
import { OperationField, OperationFieldError } from "./operation-field-error";
import { articleSlug, type ArticleFormat } from "@/lib/article-editorial";
import ArticleBody from "../article-body";

const EditorImage = TiptapImage.extend({
  addAttributes() {
    return { ...this.parent?.(), previewSrc: { default: null, rendered: false } };
  },
  renderHTML({ node, HTMLAttributes }) {
    const src = HTMLAttributes.src;
    return ["img", { ...HTMLAttributes, src: node.attrs.previewSrc || (articleAttachmentId(src) ? adminPath + src : src) }];
  },
});

const textAlignments = [
  { value: "left", label: "Căn trái", icon: AlignLeft },
  { value: "center", label: "Căn giữa", icon: AlignCenter },
  { value: "right", label: "Căn phải", icon: AlignRight },
  { value: "justify", label: "Căn đều hai bên", icon: AlignJustify },
] as const;
const alignableBlocks = ["paragraph", "heading"];
const TextAlignment = Extension.create({
  name: "articleTextAlignment",
  addGlobalAttributes() {
    return [{
      types: alignableBlocks,
      attributes: {
        textAlign: {
          default: "left",
          parseHTML: element => isArticleTextAlignment(element.style.textAlign) ? element.style.textAlign : "left",
          renderHTML: ({ textAlign }) => isArticleTextAlignment(textAlign) && textAlign !== "left" ? { style: `text-align: ${textAlign}` } : {},
        },
      },
    }];
  },
});
const extensions = [StarterKit.configure({ code: false, codeBlock: false, dropcursor: false,
  horizontalRule: false, link: false, heading: { levels: [2, 3] } }), EditorImage, TextAlignment];
const imageTypes = "image/jpeg,image/png,image/webp";

export function ArticlePreviewButton() {
  return <button type="button" className="festival-button outlined admin-button-refined"
    onClick={event => event.currentTarget.form?.querySelector<HTMLDialogElement>(".article-preview-dialog")?.showModal()}>
    <Eye size={17} aria-hidden="true" /> Xem trước
  </button>;
}

export function ArticlePublicationFields({ byline, publishedDate }: { byline: string; publishedDate: string }) {
  return <div className="article-publication-fields">
    <OperationField required={false}><span className="article-field-label"><CalendarDays size={16} aria-hidden="true" /> Ngày xuất bản</span>
      <input name="publicationDate" type="date" lang="vi" defaultValue={publishedDate} aria-label="Ngày xuất bản" />
      <small className="supporting">Ngày hiển thị trên bài sau khi xuất bản. Bỏ trống để dùng ngày công bố.</small>
      <OperationFieldError name="publicationDate" />
    </OperationField>
    <OperationField required={false}><span>Tác giả biên tập</span>
      <input name="editorByline" defaultValue={byline} maxLength={120} placeholder="Nhập tên tác giả hiển thị" />
      <OperationFieldError name="editorByline" />
    </OperationField>
  </div>;
}

const contentFormats = [
  { key: "rich", label: "Văn bản", icon: FileText },
  { key: "document", label: "Tài liệu (PDF/Doc)", icon: DocumentIcon },
  { key: "video", label: "Video", icon: Video },
] as const;

export default function ArticleEditor({ body = "", cover = "", coverAlt = "", title = "", slug = "", excerpt = "", featured = false,
  author, status, creating, mayPublish, reviewers, categories, publishedDate = "", initialFormat = "rich", initialMediaUrl = "", showOnHome = true }: {
  body?: string; cover?: string; coverAlt?: string; title?: string; slug?: string; excerpt?: string; featured?: boolean;
  author: string; status: string; creating: boolean; mayPublish: boolean; reviewers: { value: string; label: string }[]; categories?: ReactNode;
  publishedDate?: string; initialFormat?: ArticleFormat; initialMediaUrl?: string; showOnHome?: boolean;
}) {
  const id = useId();
  const [format, setFormat] = useState<ArticleFormat>(initialFormat);
  const [mediaUrl, setMediaUrl] = useState(initialMediaUrl);
  const [headline, setHeadline] = useState(title);
  const [path, setPath] = useState(slug);
  const [autoSlug, setAutoSlug] = useState(!slug);
  const [summary, setSummary] = useState(excerpt);
  const [intent, setIntent] = useState("draft");
  const [localCover, setLocalCover] = useState("");
  const preview = useRef<HTMLDialogElement>(null);
  const [content, setContent] = useState(() => JSON.stringify(readArticleDocument(body)));
  const [imageOpen, setImageOpen] = useState(false);
  const [imageSource, setImageSource] = useState<"file" | "link">("file");
  const [inlineFiles, setInlineFiles] = useState<File[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageError, setImageError] = useState("");
  const [removeCover, setRemoveCover] = useState(false);
  const [hasFile, setHasFile] = useState(false);
  const [hasInlineUploads, setHasInlineUploads] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploads = useRef(new Map<string, { file: File; previewSrc: string }>());
  useEffect(() => () => { if (localCover) URL.revokeObjectURL(localCover); }, [localCover]);
  const previewCover = removeCover ? "" : localCover || cover;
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
      setHasInlineUploads(transfer.files.length > 0);
    },
  });
  const active = useEditorState({ editor, selector: ({ editor: instance }) => ({
    bold: instance?.isActive("bold"), italic: instance?.isActive("italic"), underline: instance?.isActive("underline"),
    strike: instance?.isActive("strike"),
    heading: instance?.isActive("heading", { level: 2 }), bullets: instance?.isActive("bulletList"),
    numbers: instance?.isActive("orderedList"), undo: instance?.can().undo(), redo: instance?.can().redo(),
    alignment: textAlignments.find(({ value }) => instance?.isActive({ textAlign: value }))?.value,
    canAlign: !!instance && alignableBlocks.some(type => instance.can().updateAttributes(type, {})),
  }) });

  function addImage() {
    if (!editor) return;
    const alt = imageAlt.trim();
    if (!alt) { setImageError("Nhập mô tả ảnh."); return; }

    if (imageSource === "link") {
      const src = articleImageUrl(imageUrl.trim());
      if (!src) { setImageError("Nhập liên kết HTTPS hợp lệ."); return; }
      editor.chain().focus().setImage({ src, alt }).run();
    } else {
      if (!inlineFiles.length || inlineFiles.some(file => !imageTypes.split(",").includes(file.type) ||
        !file.size || file.size > articleImageMaxBytes)) {
        setImageError("Chọn tệp JPG, PNG hoặc WebP tối đa 750 KB.");
        return;
      }
      if (new Set(articleAttachmentIds(editor.getJSON())).size + inlineFiles.length > maxArticleUploads) {
        setImageError(`Mỗi bài viết tải tối đa ${maxArticleUploads} ảnh từ máy.`);
        return;
      }
      const images = inlineFiles.map(file => {
        const uploadId = crypto.randomUUID();
        const previewSrc = URL.createObjectURL(file);
        uploads.current.set(uploadId, { file: new File([file], uploadId, { type: file.type }), previewSrc });
        return { type: "image", attrs: { src: articleAttachmentPath + uploadId, alt, previewSrc } };
      });
      editor.chain().focus().insertContent(images).run();
    }
    setInlineFiles([]);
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
    <input ref={fileInput} type="file" name={hasInlineUploads ? "bodyImages" : undefined} hidden multiple />
    <div className="article-compose">
      <div className="article-compose-main">
        <div className="article-compose-card article-title-card">
          <OperationField><span>Tiêu đề bài viết</span>
            <input name="title" aria-label="Tiêu đề" required maxLength={160} placeholder="Nhập tiêu đề bài viết"
              value={headline} onChange={event => {
                setHeadline(event.target.value);
                if (autoSlug) setPath(articleSlug(event.target.value));
              }} />
            <OperationFieldError name="title" />
          </OperationField>
          <div className="ops-field">
            <div className="article-field-heading">
              <label htmlFor={id + "-slug"}>Đường dẫn tĩnh (slug)</label>
              <button type="button" className="article-sync-slug" onClick={() => { setPath(articleSlug(headline)); setAutoSlug(true); }}>
                <RefreshCw size={14} aria-hidden="true" /> Đồng bộ từ tiêu đề
              </button>
            </div>
            <div className="article-slug-field"><span aria-hidden="true">/tin-tuc/</span>
              <input id={id + "-slug"} name="slug" value={path} maxLength={42} placeholder="ten-bai-viet"
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*" onChange={event => { setPath(event.target.value); setAutoSlug(false); }} />
            </div>
            <OperationFieldError name="slug" />
          </div>
          <div className="ops-field">
            <div className="article-field-heading"><label htmlFor={id + "-excerpt"}>Mô tả ngắn</label>
              <span className="supporting">{summary.length}/160 ký tự</span>
            </div>
            <textarea id={id + "-excerpt"} name="excerpt" rows={3} maxLength={160} value={summary}
              placeholder="Tóm tắt hiển thị trong danh sách tin và kết quả tìm kiếm" onChange={event => setSummary(event.target.value)} />
            <OperationFieldError name="excerpt" />
          </div>
        </div>
        <div className="article-compose-card ops-field">
          <div className="article-content-heading">
            <h2 id={id} className="article-card-heading"><FileText size={17} aria-hidden="true" /> Nội dung bài viết</h2>
            <fieldset className="article-format-options" aria-label="Định dạng nội dung">
              {contentFormats.map(({ key, label, icon: Icon }) => <label className="article-intent-option" key={key}>
                <input type="radio" name="articleFormat" value={key} checked={format === key} onChange={() => setFormat(key)} />
                <span><Icon size={16} aria-hidden="true" /> {label}</span>
              </label>)}
            </fieldset>
          </div>
          <OperationFieldError name="articleFormat" />
          {format !== "rich" && <OperationField><span>{format === "document" ? "Liên kết tài liệu" : "Liên kết video"}</span>
            <input name="mediaUrl" type="url" required maxLength={1000} value={mediaUrl} placeholder="https://…"
              onChange={event => setMediaUrl(event.target.value)} />
            <small className="supporting">{format === "document" ? "Dán liên kết HTTPS tới tệp PDF hoặc Word mà người đọc có thể mở."
              : "Dán liên kết HTTPS. Video YouTube sẽ phát được ngay trong bài."}</small>
            <OperationFieldError name="mediaUrl" />
          </OperationField>}
          {format !== "rich" && <span className="supporting article-editor-caption">Nội dung bổ sung (không bắt buộc)</span>}
          <button className="festival-button outlined admin-button-refined article-add-image" type="button"
            aria-expanded={imageOpen} aria-controls={imageOpen ? id + "-image" : undefined}
            disabled={!editor} onClick={() => setImageOpen(value => !value)}>
            <ImagePlus size={16} aria-hidden="true" /> Chèn ảnh
          </button>
          <div className="article-editor-shell">
            <div className="article-editor-tools" role="group" aria-label="Định dạng văn bản">
              <button type="button" aria-label="In đậm" title="In đậm" aria-pressed={Boolean(active?.bold)} disabled={!editor} onClick={() => editor?.chain().focus().toggleBold().run()}><Bold size={17} /></button>
              <button type="button" aria-label="In nghiêng" title="In nghiêng" aria-pressed={Boolean(active?.italic)} disabled={!editor} onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic size={17} /></button>
              <button type="button" aria-label="Gạch chân" title="Gạch chân" aria-pressed={Boolean(active?.underline)} disabled={!editor} onClick={() => editor?.chain().focus().toggleUnderline().run()}><Underline size={17} /></button>
              <button type="button" aria-label="Gạch ngang" title="Gạch ngang" aria-pressed={Boolean(active?.strike)} disabled={!editor} onClick={() => editor?.chain().focus().toggleStrike().run()}><Strikethrough size={17} /></button>
              <button type="button" aria-label="Tiêu đề mục" title="Tiêu đề mục" aria-pressed={Boolean(active?.heading)} disabled={!editor} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={17} /></button>
              {textAlignments.map(({ value, label, icon: Icon }) =>
                <button key={value} type="button" aria-label={label} title={label} aria-pressed={active?.alignment === value} disabled={!active?.canAlign}
                  onClick={() => editor?.chain().focus().updateAttributes("paragraph", { textAlign: value })
                    .updateAttributes("heading", { textAlign: value }).run()}>
                  <Icon size={17} aria-hidden="true" />
                </button>
              )}
              <button type="button" aria-label="Danh sách dấu đầu dòng" title="Danh sách dấu đầu dòng" aria-pressed={Boolean(active?.bullets)} disabled={!editor} onClick={() => editor?.chain().focus().toggleBulletList().run()}><List size={17} /></button>
              <button type="button" aria-label="Danh sách đánh số" title="Danh sách đánh số" aria-pressed={Boolean(active?.numbers)} disabled={!editor} onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered size={17} /></button>
              <button type="button" aria-label="Hoàn tác" title="Hoàn tác" disabled={!active?.undo} onClick={() => editor?.chain().focus().undo().run()}><Undo2 size={17} /></button>
              <button type="button" aria-label="Làm lại" title="Làm lại" disabled={!active?.redo} onClick={() => editor?.chain().focus().redo().run()}><Redo2 size={17} /></button>
            </div>
            {imageOpen && <div className="article-editor-image" id={id + "-image"}>
              <div className="article-image-sources" role="group" aria-label="Nguồn ảnh">
                <button type="button" aria-pressed={imageSource === "file"} onClick={() => { setImageSource("file"); setImageError(""); }}>
                  <Upload size={15} aria-hidden="true" /> Từ máy
                </button>
                <button type="button" aria-pressed={imageSource === "link"} onClick={() => { setImageSource("link"); setInlineFiles([]); setImageError(""); }}>
                  <Link2 size={15} aria-hidden="true" /> Liên kết HTTPS
                </button>
              </div>
              <div className="article-image-fields">
                {imageSource === "file" ? <div className="ops-field">
                  <label htmlFor={id + "-image-file"}>Tệp ảnh</label>
                  <input id={id + "-image-file"} type="file" accept={imageTypes} multiple aria-describedby={id + "-image-hint"}
                    onChange={event => {
                      setInlineFiles(Array.from(event.target.files ?? []));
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
        <div className="article-compose-card article-cover-card" role="group" aria-label="Ảnh đại diện (thumbnail)">
          <h2 className="article-card-heading"><ImagePlus size={17} aria-hidden="true" /> Ảnh đại diện</h2>
          {previewCover && <Image className="article-cover-preview" src={previewCover} alt={coverAlt || "Xem trước ảnh đại diện"} width={480} height={270} unoptimized />}
          {cover && <label className="check-option"><input type="checkbox" name="removeCover" checked={removeCover}
            onChange={event => { setRemoveCover(event.target.checked); setHasFile(false); setLocalCover(""); }} /> Bỏ ảnh bìa</label>}
          <OperationFieldError name="removeCover" />
          {!removeCover && <>
            <OperationField required={false} className="article-cover-file-field">
              <span className="article-cover-dropzone"><span className="article-cover-icon"><ImagePlus size={21} aria-hidden="true" /></span>
                <strong>Chọn ảnh đại diện</strong><small>JPG, PNG hoặc WebP · Tối đa 750 KB</small>
              </span>
              <input type="file" name={hasFile ? "coverFile" : undefined} accept="image/jpeg,image/png,image/webp" onChange={event => {
                const file = event.target.files?.[0];
                const valid = file && imageTypes.split(",").includes(file.type) && file.size > 0 && file.size <= articleImageMaxBytes;
                event.target.setCustomValidity(file && !valid ? "Chọn ảnh JPG, PNG hoặc WebP tối đa 750 KB." : "");
                setHasFile(Boolean(valid));
                setLocalCover(valid ? URL.createObjectURL(file) : "");
              }} /><OperationFieldError name="coverFile" />
            </OperationField>
            {(cover || hasFile) && <OperationField><span>Mô tả ảnh bìa</span>
              <input name="coverAlt" defaultValue={coverAlt} maxLength={160} required /><OperationFieldError name="coverAlt" />
            </OperationField>}
          </>}
        </div>
        <div className="article-compose-card article-publishing" role="group" aria-labelledby={id + "-publishing"}>
          <h2 id={id + "-publishing"} className="article-card-heading"><ClipboardCheck size={17} aria-hidden="true" /> Xuất bản và trạng thái</h2>
          <fieldset className="article-placement">
            <legend>Nơi hiển thị bài viết</legend>
            <label><input type="radio" name="articlePlacement" value="news" defaultChecked={!showOnHome} />
              <FileText size={16} aria-hidden="true" /><span><strong>Chỉ mục Tin tức</strong><small>Hiển thị trong danh sách tin và chuyên mục.</small></span></label>
            <label><input type="radio" name="articlePlacement" value="home" defaultChecked={showOnHome} />
              <House size={16} aria-hidden="true" /><span><strong>Tin tức và trang chủ</strong><small>Có thể xuất hiện trong mục Thông báo trên trang chủ.</small></span></label>
          </fieldset>
          {creating ? <fieldset className="article-intent"><legend>Trạng thái khi tạo</legend>
            {[["draft", "Bản nháp"], ["review", "Gửi duyệt"], ...(mayPublish ? [["published", "Xuất bản"]] : [])].map(([value, label]) =>
              <label className="article-intent-option" key={value}>
                <input type="radio" name="articleIntent" value={value} checked={intent === value} onChange={() => setIntent(value)} />
                <span>{label}</span>
              </label>)}
            <p className="supporting">{intent === "review" ? "Bài sẽ vào hàng chờ Duyệt Tin." :
              intent === "published" ? "Bài sẽ hiển thị công khai trong mục Tin tức." : "Lưu bài để tiếp tục chỉnh sửa."}</p>
          </fieldset> : <p className="article-publishing-state">Trạng thái <strong>{status}</strong></p>}
          {creating && intent === "review" && reviewers.length > 0 && <OperationField required={false}><span>Người duyệt</span>
            <select name="reviewer" defaultValue=""><option value="">Ban điều hành</option>
              {reviewers.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <OperationFieldError name="reviewer" />
          </OperationField>}
          <label className="article-featured">
            <span><strong>Tin nổi bật</strong><small>Ưu tiên hiển thị ở các vị trí đã chọn.</small></span>
            <input name="featured" type="checkbox" role="switch" defaultChecked={featured} />
          </label>
          <ArticlePublicationFields byline={author} publishedDate={publishedDate} />
        </div>
        {categories}
      </div>
    </div>
    <dialog className="ops-confirm-dialog article-preview-dialog" aria-labelledby={id + "-preview"} ref={preview}>
      <div className="article-field-heading">
        <h2 id={id + "-preview"}>Xem trước bài viết</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng xem trước" onClick={() => preview.current?.close()}><X size={19} /></button>
      </div>
      <article>
        <h3>{headline.trim() || "Bài viết chưa có tiêu đề"}</h3>
        {summary.trim() && <p>{summary}</p>}
        {previewCover && <Image className="article-cover-preview" src={previewCover} alt="" width={960} height={540} unoptimized />}
        <ArticleBody body={content} draft previewImages format={format} mediaUrl={mediaUrl}
          localImage={uploadId => uploads.current.get(uploadId)?.previewSrc} />
      </article>
    </dialog>
  </>;
}
