"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import { CalendarDays, ClipboardCheck, Eye, File as DocumentIcon, FileText, Globe, House, ImagePlus, Link2, RefreshCw, Upload, Video, X } from "lucide-react";
import { Editor as TinyMCE } from "@tinymce/tinymce-react";
import type { Editor } from "tinymce";
import { generateHTML, generateJSON } from "@tiptap/react";
import { adminPath } from "@/lib/admin-path";
import { articleAttachmentId, articleAttachmentIds, articleAttachmentPath, articleLibraryImagePath, articleImageMaxBytes, articleImageUrl,
  maxArticleUploads, readArticleDocument } from "@/lib/article-document";
import { OperationField, OperationFieldError } from "./operation-field-error";
import { articleSlug, type ArticleFormat } from "@/lib/article-editorial";
import { articleFileOptions, validArticleFile, type ArticleFileLink } from "@/lib/article-file";
import ArticleBody from "../article-body";
import { articleSchema } from "./article-editor-schema";

const imageTypes = "image/jpeg,image/png,image/webp";
function setInputFile(input: HTMLInputElement, file?: File) {
  const transfer = new DataTransfer();
  if (file) transfer.items.add(file);
  input.files = transfer.files;
}

function validImage(file: File) {
  return imageTypes.split(",").includes(file.type) && file.size > 0 && file.size <= articleImageMaxBytes;
}

function useUpload() {
  const [upload, setUpload] = useState<{ file: File; href: string; name: string }>();
  useEffect(() => () => { if (upload) URL.revokeObjectURL(upload.href); }, [upload]);
  return [upload, (file?: File) => setUpload(file && { file, href: URL.createObjectURL(file), name: file.name })] as const;
}

const tinyArticleOptions = {
  height: 440,
  min_height: 280,
  menubar: "edit view insert format table tools",
  plugins: "lists advlist link table searchreplace fullscreen wordcount",
  toolbar: "undo redo | bold italic underline strikethrough | alignleft aligncenter alignright alignjustify | blocks bullist numlist outdent indent | link table forecolor backcolor removeformat fullscreen",
  toolbar_mode: "sliding" as const,
  block_formats: "Đoạn văn=p; Tiêu đề 2=h2; Tiêu đề 3=h3",
  color_map: ["164492", "Xanh dương", "135b39", "Xanh lá", "922331", "Đỏ", "734408", "Vàng",
    "d9eaff", "Nền xanh dương", "d6f5dd", "Nền xanh lá", "ffe3e7", "Nền đỏ", "ffefb4", "Nền vàng"],
  custom_colors: false,
  convert_urls: false,
  paste_data_images: false,
  indent_use_margin: false,
  indentation: "24px",
  content_style: "body { font: 16px/1.65 system-ui, sans-serif; } img { max-width: 100%; height: auto; }",
  valid_elements: "p[style|data-article-indent],h2[style|data-article-indent],h3[style|data-article-indent],strong/b,em/i,u,s/strike,span[style|data-article-ink|data-article-highlight],a[href],ul,ol,li,blockquote,br,img[src|alt],table,thead,tbody,tfoot,tr,td[colspan|rowspan],th[colspan|rowspan]",
  valid_styles: { "*": "text-align,padding-left,color,background-color,text-decoration" },
  promotion: false,
  branding: false,
};

function insertImages(editor: Editor, images: { src: string; alt: string }[]) {
  const html = images.map(({ src, alt }) => editor.dom.createHTML("img", { src, alt })).join("");
  editor.focus();
  editor.insertContent(html);
}

export function ArticlePreviewButton() {
  return <button type="button" className="festival-button outlined admin-button-refined"
    onClick={event => {
      const dialog = event.currentTarget.form?.querySelector<HTMLDialogElement>(".article-preview-dialog");
      dialog?.showModal();
      dialog?.scrollTo(0, 0);
    }}>
    <Eye size={17} aria-hidden="true" /> Xem trước
  </button>;
}

export function ArticlePlacement({ placement }: { placement: "news" | "home" | "all" }) {
  return <fieldset className="article-placement">
    <legend>Nơi hiển thị bài viết</legend>
    <label><input type="radio" name="articlePlacement" value="news" defaultChecked={placement === "news"} />
      <FileText size={16} aria-hidden="true" /><span><strong>Chỉ mục Tin tức</strong><small>Hiển thị trong Tin tức và trên các trang được chọn ở phần phân loại.</small></span></label>
    <label><input type="radio" name="articlePlacement" value="home" defaultChecked={placement === "home"} />
      <House size={16} aria-hidden="true" /><span><strong>Tin tức và trang chủ</strong><small>Hiển thị trong mục Tin tức và trên trang chủ.</small></span></label>
    <label><input type="radio" name="articlePlacement" value="all" defaultChecked={placement === "all"} />
      <Globe size={16} aria-hidden="true" /><span><strong>Tất cả các trang</strong><small>Hiển thị trong mục Tin tức trên trang chủ và các trang công khai khác.</small></span></label>
  </fieldset>;
}

export function ArticlePublicationFields({ byline, publishedDate }: { byline: string; publishedDate: string }) {
  return <div className="article-publication-fields">
    <OperationField required={false}><span className="article-field-label"><CalendarDays size={16} aria-hidden="true" /> Ngày xuất bản</span>
      <input name="publicationDate" type="date" lang="vi" defaultValue={publishedDate} aria-label="Ngày xuất bản" />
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
  author, status, creating, mayPublish, reviewers, categories, publishedDate = "", initialFormat = "rich", initialMediaUrl = "",
  initialMediaFile, placement = "all" }: {
  body?: string; cover?: string; coverAlt?: string; title?: string; slug?: string; excerpt?: string; featured?: boolean;
  author: string; status: string; creating: boolean; mayPublish: boolean; reviewers: { value: string; label: string }[]; categories?: ReactNode;
  publishedDate?: string; initialFormat?: ArticleFormat; initialMediaUrl?: string; placement?: "all" | "home" | "news";
  initialMediaFile?: ArticleFileLink;
}) {
  const id = useId();
  const [format, setFormat] = useState<ArticleFormat>(initialFormat);
  const [documentFile, setDocumentFile] = useUpload();
  const [videoFile, setVideoFile] = useUpload();
  const chosenMedia = format === "document" ? documentFile : format === "video" ? videoFile : undefined;
  const setChosenMedia = format === "document" ? setDocumentFile : setVideoFile;
  const [mediaError, setMediaError] = useState("");
  const [draggingMedia, setDraggingMedia] = useState(false);
  const mediaInput = useRef<HTMLInputElement>(null);
  const storedMedia = format === initialFormat ? initialMediaFile : undefined;
  const legacyMediaUrl = format === initialFormat ? initialMediaUrl : "";
  const [headline, setHeadline] = useState(title);
  const [path, setPath] = useState(slug);
  const [autoSlug, setAutoSlug] = useState(!slug);
  const [summary, setSummary] = useState(excerpt);
  const [intent, setIntent] = useState("draft");
  const [localCover, setLocalCover] = useUpload();
  const [coverDescription, setCoverDescription] = useState(coverAlt);
  const [coverError, setCoverError] = useState("");
  const coverInput = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLDialogElement>(null);
  const [content, setContent] = useState(() => JSON.stringify(readArticleDocument(body)));
  const [imageOpen, setImageOpen] = useState(false);
  const editor = useRef<Editor>(null);
  const [editorReady, setEditorReady] = useState(false);
  const [imageSource, setImageSource] = useState<"file" | "link">("file");
  const [inlineFiles, setInlineFiles] = useState<File[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageError, setImageError] = useState("");
  const [removeCover, setRemoveCover] = useState(false);
  const [hasInlineUploads, setHasInlineUploads] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploads = useRef(new Map<string, { file: File; previewSrc: string }>());
  const previewCover = removeCover ? "" : localCover?.href || cover;
  useEffect(() => {
    const pending = uploads.current;
    return () => {
      for (const { previewSrc } of pending.values()) URL.revokeObjectURL(previewSrc);
      pending.clear();
    };
  }, []);
  function updateContent(html: string) {
    const template = document.createElement("template");
    template.innerHTML = html;
    for (const image of template.content.querySelectorAll("img")) {
      const source = image.getAttribute("src") ?? "";
      const src = source.startsWith(location.origin + adminPath + articleAttachmentPath) ? source.slice(location.origin.length) : source;
      const uploaded = [...uploads.current].find(([, item]) => item.previewSrc === src)?.[0];
      if (uploaded) image.setAttribute("src", articleAttachmentPath + uploaded);
      else if (src.startsWith(adminPath) && articleAttachmentId(src.slice(adminPath.length))) image.setAttribute("src", src.slice(adminPath.length));
    }
    const doc = generateJSON(template.innerHTML, articleSchema);
    setContent(JSON.stringify(doc));
    if (!fileInput.current) return;
    const transfer = new DataTransfer();
    for (const id of new Set(articleAttachmentIds(doc))) {
      const upload = uploads.current.get(id);
      if (upload) transfer.items.add(upload.file);
    }
    fileInput.current.files = transfer.files;
    setHasInlineUploads(transfer.files.length > 0);
  }

  function selectMedia(file: File | undefined, input: HTMLInputElement) {
    setMediaError("");
    if (format === "rich") return;
    if (!file) { setInputFile(input, chosenMedia?.file); return; }
    const options = articleFileOptions[format];
    if (!validArticleFile(file, format)) {
      setInputFile(input, chosenMedia?.file);
      setMediaError(`Chọn tệp ${options.formats}, tối đa ${options.limit}.`);
      return;
    }
    setInputFile(input, file);
    setChosenMedia(file);
  }

  function addImage() {
    const instance = editor.current;
    if (!instance) return;
    const alt = imageAlt.trim();
    if (!alt) { setImageError("Nhập mô tả ảnh."); return; }

    if (imageSource === "link") {
      const input = imageUrl.trim();
      const src = articleImageUrl(input.startsWith(location.origin + articleLibraryImagePath) ? input.slice(location.origin.length) : input);
      if (!src) { setImageError("Nhập liên kết HTTPS hoặc đường dẫn ảnh từ Medias."); return; }
      insertImages(instance, [{ src, alt }]);
    } else {
      if (!inlineFiles.length || inlineFiles.some(file => !validImage(file))) {
        setImageError("Chọn tệp JPG, PNG hoặc WebP tối đa 750 KB.");
        return;
      }
      if (new Set(articleAttachmentIds(JSON.parse(content))).size + inlineFiles.length > maxArticleUploads) {
        setImageError(`Mỗi bài viết tải tối đa ${maxArticleUploads} ảnh từ máy.`);
        return;
      }
      const images = inlineFiles.map(file => {
        const uploadId = crypto.randomUUID();
        const previewSrc = URL.createObjectURL(file);
        uploads.current.set(uploadId, { file: new File([file], uploadId, { type: file.type }), previewSrc });
        return { src: previewSrc, alt };
      });
      insertImages(instance, images);
    }
    updateContent(instance.getContent({ format: "raw" }));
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
                <input type="radio" name="articleFormat" value={key} checked={format === key} onChange={() => {
                  setFormat(key); setMediaError(""); setDraggingMedia(false);
                }} />
                <span><Icon size={16} aria-hidden="true" /> {label}</span>
              </label>)}
            </fieldset>
          </div>
          <OperationFieldError name="articleFormat" />
          {format !== "rich" && <div className="article-media-upload ops-field">
            <label className="article-media-dropzone" data-dragging={draggingMedia || undefined}
              onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; setDraggingMedia(true); }}
              onDragLeave={event => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDraggingMedia(false); }}
              onDrop={event => {
                event.preventDefault();
                setDraggingMedia(false);
                if (mediaInput.current && !mediaInput.current.matches(":disabled")) selectMedia(event.dataTransfer.files[0], mediaInput.current);
              }}>
              <span className="article-cover-icon"><Upload size={23} aria-hidden="true" /></span>
              <strong>{format === "document" ? "Chọn hoặc tải tài liệu lên" : "Chọn hoặc tải video lên"}</strong>
              <span id={id + "-media-hint"}>{articleFileOptions[format].formats} · Tối đa {articleFileOptions[format].limit}</span>
              <span className="article-media-drag-hint">Bấm để chọn tệp hoặc kéo thả vào đây</span>
              <input key={format} ref={input => {
                mediaInput.current = input;
                if (input && chosenMedia && !input.files?.length) setInputFile(input, chosenMedia.file);
              }} type="file" name={chosenMedia ? "articleFile" : undefined}
                accept={articleFileOptions[format].accept} required={!storedMedia && !legacyMediaUrl}
                aria-label={format === "document" ? "Tải tài liệu" : "Tải video"} aria-describedby={id + "-media-hint"}
                onChange={event => selectMedia(event.target.files?.[0], event.currentTarget)} />
            </label>
            {(chosenMedia || storedMedia || legacyMediaUrl) && <div className="article-media-selected">
              <DocumentIcon size={17} aria-hidden="true" />
              <span>{chosenMedia?.name || storedMedia?.name || "Đang dùng liên kết đã lưu"}</span>
              {chosenMedia && <button type="button" className="admin-icon-button" aria-label="Bỏ tệp đã chọn" onClick={() => {
                if (mediaInput.current) mediaInput.current.value = "";
                setChosenMedia(undefined);
              }}><X size={17} aria-hidden="true" /></button>}
            </div>}
            {mediaError && <p className="form-error" role="alert">{mediaError}</p>}
            <OperationFieldError name="articleFile" />
          </div>}
          <button className="festival-button outlined admin-button-refined article-add-image" type="button" hidden={format !== "rich"}
            aria-expanded={imageOpen} aria-controls={imageOpen ? id + "-image" : undefined}
            disabled={!editorReady} onClick={() => setImageOpen(value => !value)}>
            <ImagePlus size={16} aria-hidden="true" /> Chèn ảnh
          </button>
          <div className="article-editor-shell" hidden={format !== "rich"}>
            {imageOpen && <div className="article-editor-image" id={id + "-image"}>
              <div className="article-image-sources" role="group" aria-label="Nguồn ảnh">
                <button type="button" aria-pressed={imageSource === "file"} onClick={() => { setImageSource("file"); setImageError(""); }}>
                  <Upload size={15} aria-hidden="true" /> Từ máy
                </button>
                <button type="button" aria-pressed={imageSource === "link"} onClick={() => { setImageSource("link"); setInlineFiles([]); setImageError(""); }}>
                  <Link2 size={15} aria-hidden="true" /> Liên kết HTTPS hoặc Medias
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
                </div> : <label className="ops-field">Liên kết HTTPS hoặc đường dẫn từ Medias
                  <input type="text" inputMode="url" maxLength={1000} value={imageUrl} onKeyDown={insertImageOnEnter}
                    onChange={event => { setImageUrl(event.target.value); setImageError(""); }} />
                  <a href={adminPath + "?m=media"} target="_blank" rel="noopener noreferrer">Mở Medias trong thẻ mới</a>
                </label>}
                <label className="ops-field">Mô tả ảnh<input maxLength={160} value={imageAlt} onKeyDown={insertImageOnEnter}
                  onChange={event => { setImageAlt(event.target.value); setImageError(""); }} /></label>
              </div>
              <button className="festival-button outlined admin-button-refined article-insert-image" type="button" onClick={addImage}>
                <ImagePlus size={16} aria-hidden="true" /> Chèn vào bài
              </button>
              {imageError && <p role="alert" className="form-error">{imageError}</p>}
            </div>}
            <TinyMCE id={id + "-tinymce"} tinymceScriptSrc="/tinymce/tinymce.min.js" licenseKey="gpl"
              onEditorChange={(_html, instance) => {
                // TinyMCE can serialize cached blob URLs as data URLs. Keep the original upload references.
                const form = instance.getElement().closest("form");
                if (form && editorReady && instance.isDirty()) form.dataset.unsaved = "true";
                updateContent(instance.getContent({ format: "raw" }));
              }}
              init={{ ...tinyArticleOptions, init_instance_callback: instance => {
                editor.current = instance;
                instance.resetContent(generateHTML(readArticleDocument(body), articleSchema));
                instance.getBody().setAttribute("aria-label", "Nội dung bài viết");
                instance.getBody().setAttribute("role", "textbox");
                instance.getBody().setAttribute("aria-multiline", "true");
                setEditorReady(true);
              } }} />
          </div>
          <OperationFieldError name="body" />
        </div>
      </div>
      <div className="article-compose-sidebar">
        <div className="article-compose-card article-cover-card" role="group" aria-label="Ảnh đại diện (thumbnail)">
          <h2 className="article-card-heading"><ImagePlus size={17} aria-hidden="true" /> Ảnh đại diện</h2>
          <OperationField required={false} className="article-cover-file-field">
            <span className="article-cover-dropzone">
              {previewCover ? <Image className="article-cover-preview" src={previewCover} loading="eager"
                alt={coverDescription.trim() || "Ảnh bìa"} width={480} height={270} unoptimized
                onError={() => setCoverError("Không đọc được ảnh bìa. Vui lòng chọn lại ảnh.")} /> :
                <span className="article-cover-icon"><ImagePlus size={21} aria-hidden /></span>}
              <strong>{previewCover ? "Thay ảnh bìa" : "Chọn ảnh đại diện"}</strong>
              <small>Chọn hoặc kéo thả JPG, PNG, WebP · Tối đa 750 KB</small>
            </span>
            <input ref={coverInput} type="file" name={localCover ? "coverFile" : undefined} accept={imageTypes}
              aria-label="Chọn ảnh đại diện" onChange={event => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                if (!file || !validImage(file)) {
                  setInputFile(input, localCover?.file);
                  if (file) setCoverError("Chọn ảnh JPG, PNG hoặc WebP tối đa 750 KB.");
                  return;
                }
                setCoverError("");
                setRemoveCover(false);
                setLocalCover(file);
              }} />
          </OperationField>
          {coverError && <small role="alert" className="ops-field-error">{coverError}</small>}
          <OperationFieldError name="coverFile" />
          <OperationFieldError name="removeCover" />
          {removeCover && <input type="hidden" name="removeCover" value="on" />}
          {(previewCover || removeCover) && <div className="article-cover-actions">
            {previewCover && <button type="button" onClick={() => {
              if (coverInput.current) coverInput.current.value = "";
              setLocalCover();
              setRemoveCover(Boolean(cover));
              setCoverError("");
            }}><X size={15} aria-hidden />Bỏ ảnh bìa</button>}
            {cover && (removeCover || localCover) && <button type="button" onClick={() => {
              if (coverInput.current) coverInput.current.value = "";
              setLocalCover();
              setRemoveCover(false);
              setCoverDescription(coverAlt);
              setCoverError("");
            }}><RefreshCw size={15} aria-hidden />Khôi phục ảnh đã lưu</button>}
          </div>}
          {previewCover && <OperationField><span>Mô tả ảnh bìa</span>
            <input name="coverAlt" value={coverDescription} onChange={event => setCoverDescription(event.target.value)}
              maxLength={160} required /><OperationFieldError name="coverAlt" />
          </OperationField>}
        </div>
        <div className="article-compose-card article-publishing" role="group" aria-labelledby={id + "-publishing"}>
          <h2 id={id + "-publishing"} className="article-card-heading"><ClipboardCheck size={17} aria-hidden="true" /> Xuất bản và trạng thái</h2>
          <ArticlePlacement placement={placement} />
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
    <dialog className="ops-confirm-dialog article-preview-dialog" aria-labelledby={id + "-preview"} ref={preview}
      onBeforeToggle={event => {
        if (event.newState === "open" && editor.current?.initialized) {
          updateContent(editor.current.getContent({ format: "raw" }));
        }
      }}
      onClose={() => preview.current?.querySelector("video")?.pause()}>
      <div className="article-field-heading">
        <h2 id={id + "-preview"}>Xem trước bài viết</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng xem trước" onClick={() => preview.current?.close()}><X size={19} /></button>
      </div>
      {imageOpen && format === "rich" && (inlineFiles.length > 0 || imageUrl.trim()) &&
        <p role="status">Ảnh đang chọn chưa được chèn. Đóng xem trước và bấm “Chèn vào bài” để thêm ảnh.</p>}
      <article>
        <h3>{headline.trim() || "Bài viết chưa có tiêu đề"}</h3>
        {summary.trim() && <p>{summary}</p>}
        {previewCover && <Image className="article-cover-preview" src={previewCover} alt={coverDescription.trim() || "Ảnh bìa"} loading="eager" width={960} height={540} unoptimized />}
        <ArticleBody body={content} draft previewImages format={format} mediaUrl={legacyMediaUrl} mediaFile={chosenMedia ?? storedMedia}
          localImage={uploadId => uploads.current.get(uploadId)?.previewSrc} />
      </article>
    </dialog>
  </>;
}
