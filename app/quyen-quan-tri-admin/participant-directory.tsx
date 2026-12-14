"use client";

import { ChevronLeft, ChevronRight, LockKeyhole, LockKeyholeOpen, Pencil, Plus, Search, Trash2, UsersRound, X } from "lucide-react";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { adminPath } from "@/lib/admin-path";
import { adminListPageSize } from "@/lib/admin-pagination";
import { fields, type Registration } from "@/lib/registration";
import OperationForm from "./operation-form";
import RowDetailsDialog from "./row-details-dialog";

type Participant = Registration & { verifiedAt: number; lockedAt: number | null; googleLinked: 0 | 1 };
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
});
const confirmationDate = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
});

export default function ParticipantDirectory({ entries, today, canDelete, total, page, pages, query }: {
  entries: Participant[]; today: string; canDelete: boolean; total: number; page: number; pages: number; query: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [formTarget, setFormTarget] = useState<string | null>();
  const editing = entries.find(entry => entry.email === formTarget);
  // Reset uncontrolled inputs when the refreshed row arrives, even if the save result arrived first.
  const savedValues = editing && JSON.stringify(fields.map(({ name }) => editing[name]));

  useEffect(() => () => clearTimeout(searchTimer.current), []);
  useEffect(() => {
    if (search.current && search.current !== document.activeElement) search.current.value = query;
  }, [query]);

  function pageLink(nextPage: number) {
    const params = new URLSearchParams({ m: "participants", trang: String(nextPage) });
    if (query) params.set("q", query);
    return `${adminPath}?${params}`;
  }

  function open(email: string | null) {
    setFormTarget(email);
    dialog.current?.showModal();
  }

  return <>
    <section className="admin-page-intro ops-module-intro" data-color="sky">
      <div className="admin-intro-copy">
        <span className="admin-intro-icon"><UsersRound size={22} aria-hidden="true" /></span>
        <div><h1>Quản lý tài khoản người tham gia</h1><p className="supporting">Thêm tài khoản, cập nhật thông tin và quản lý quyền đăng nhập.</p></div>
      </div>
      <button className="admin-primary ops-create-link" type="button" onClick={() => open(null)}><Plus size={17} aria-hidden="true" />Thêm tài khoản</button>
    </section>
    <div className="admin-directory-toolbar">
      <Form action={adminPath} role="search" className="admin-directory-input" replace scroll={false}
        onSubmit={() => clearTimeout(searchTimer.current)}>
        <input type="hidden" name="m" value="participants" />
        <Search size={18} aria-hidden="true" />
        <input ref={search} type="search" name="q" aria-label="Tìm tài khoản người tham gia"
          placeholder="Tìm tên, email, SĐT, mã học sinh…" defaultValue={query} maxLength={254}
          onChange={event => {
            const form = event.currentTarget.form;
            clearTimeout(searchTimer.current);
            searchTimer.current = setTimeout(() => form?.requestSubmit(), 300);
          }} />
      </Form>
      <p className="admin-result-count" role="status">{total.toLocaleString("vi-VN")} {query ? "tài khoản phù hợp" : "tài khoản đã xác nhận email"}</p>
    </div>
    <section className="admin-directory-panel participant-directory" aria-label="Tài khoản người tham gia">
      {entries.length ? <table className="admin-directory-table participant-table" role="table" aria-label="Danh sách tài khoản người tham gia">
        <colgroup><col className="participant-number-col" /><col /><col className="participant-email-col" />
          <col className="participant-date-col" /><col className="participant-actions-col" /></colgroup>
        <thead role="rowgroup"><tr role="row">{["STT", "Tên tài khoản", "Email", "Ngày xác nhận", "Chi tiết"].map(label =>
          <th key={label} scope="col" role="columnheader">{label}</th>)}</tr></thead>
        <tbody role="rowgroup">{entries.map((entry, index) => {
          const verifiedAt = new Date(entry.verifiedAt);
          return <tr key={entry.email} role="row">
            <td role="cell" className="participant-number">{(page - 1) * adminListPageSize + index + 1}</td>
            <th scope="row" role="rowheader" className="participant-account">
              <strong>{entry.lastName} {entry.firstName}</strong>
            </th>
            <td role="cell" className="participant-email">
              <span className="participant-account-email">
                {entry.googleLinked === 1 && <Image src="/techfest/google-g.png" width={16} height={16} unoptimized
                  alt="Đã liên kết Google" title="Đã liên kết Google" />}
                {entry.email}
              </span>
            </td>
            <td role="cell" className="participant-date">
              <time dateTime={verifiedAt.toISOString()} title={dateTime.format(verifiedAt)}>{confirmationDate.format(verifiedAt)}</time>
            </td>
            <td role="cell" className="admin-details-cell">
              <RowDetailsDialog title={`${entry.lastName} ${entry.firstName}`} label={`Xem chi tiết tài khoản ${entry.email}`}>
                <dl className="admin-details-meta">
                  <div><dt>Email</dt><dd>{entry.email}</dd></div>
                  <div><dt>Trạng thái</dt><dd>{entry.lockedAt ? "Đã khóa" : "Đang hoạt động"}</dd></div>
                  <div><dt>Điện thoại</dt><dd>{entry.phone}</dd></div>
                  <div><dt>Mã học sinh</dt><dd>{entry.studentId || "—"}</dd></div>
                  <div><dt>Ngày sinh</dt><dd><time dateTime={entry.birthDate}>{entry.birthDate.split("-").reverse().join("/")}</time></dd></div>
                  <div><dt>Xác nhận email</dt><dd><time dateTime={verifiedAt.toISOString()}>{dateTime.format(verifiedAt)}</time></dd></div>
                </dl>
                <div className="admin-row-actions">
                  <button className="festival-button outlined" type="button" onClick={event => {
                    event.currentTarget.closest("dialog")?.close();
                    open(entry.email);
                  }}><Pencil size={14} aria-hidden="true" /> Sửa</button>
                  <OperationForm key={entry.lockedAt ? "unlock" : "lock"} module="participants"
                    operation={entry.lockedAt ? "unlock" : "lock"} record={entry.email} label={entry.lockedAt ? "Mở khóa" : "Khóa"}
                    buttonTone={entry.lockedAt ? "success" : "danger"}
                    buttonIcon={entry.lockedAt ? <LockKeyholeOpen size={14} aria-hidden="true" /> : <LockKeyhole size={14} aria-hidden="true" />} />
                  {canDelete && <OperationForm module="participants" operation="delete" record={entry.email} label="Xóa" buttonTone="danger"
                    buttonIcon={<Trash2 size={14} aria-hidden="true" />}
                    confirmation={{ message: `Xóa vĩnh viễn tài khoản ${entry.email} cùng các đơn đăng ký, lượt check-in và kết quả đánh giá gắn với tài khoản? Email và mã học sinh có thể dùng để đăng ký lại.`,
                      actionLabel: "Xóa vĩnh viễn" }} />}
                </div>
              </RowDetailsDialog>
            </td>
          </tr>;
        })}</tbody>
      </table> : <p className="admin-directory-empty">{query ? "Không tìm thấy tài khoản phù hợp." : "Chưa có tài khoản nào xác nhận email."}</p>}
    </section>
    {pages > 1 && <nav className="participant-pagination" aria-label="Phân trang tài khoản người tham gia">
      {page > 1 && <Link className="festival-button outlined" prefetch={false} href={pageLink(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" /> Trang trước
      </Link>}
      <span>Trang {page} / {pages}</span>
      {page < pages && <Link className="festival-button outlined" prefetch={false} href={pageLink(page + 1)}>
        Trang sau <ChevronRight size={16} aria-hidden="true" />
      </Link>}
    </nav>}
    <dialog ref={dialog} className="admin-staff-dialog" aria-labelledby="participant-dialog-title" onClose={() => setFormTarget(undefined)}>
      <div className="admin-dialog-heading">
        <h2 id="participant-dialog-title">{editing ? "Sửa tài khoản" : "Thêm tài khoản người tham gia"}</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng biểu mẫu" onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <p className="supporting">{editing ? "Email xác nhận dùng để đăng nhập." :
        "Người nhận mở thư mời rồi đăng nhập bằng địa chỉ Gmail nhận thư."}</p>
      {(editing || formTarget === null) && <OperationForm key={editing?.email ?? "new"} module="participants" operation={editing ? "edit" : "add"}
        label={editing ? "Lưu thay đổi" : "Gửi email kích hoạt"} record={editing?.email} editorial={Boolean(editing)}>
        <div className="ops-grid" key={savedValues}>
          {fields.map(({ name, label, ...input }) => {
            const value = name === "phone" ? editing?.phone.replace(/^\+84/, "") : editing?.[name];
            const inputType = "type" in input ? input.type : "date";
            return <label className="ops-field" key={name}>{label}
              <input name={name} type={inputType} defaultValue={value} maxLength={input.maxLength}
                max={name === "birthDate" ? today : undefined} required={name !== "studentId"}
                readOnly={name === "email" && Boolean(editing)} />
            </label>;
          })}
        </div>
      </OperationForm>}
    </dialog>
  </>;
}
