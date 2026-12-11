"use client";

import { ChevronLeft, ChevronRight, LockKeyhole, LockKeyholeOpen, Pencil, Plus, Trash2, UsersRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { adminPath } from "@/lib/admin-path";
import { fields, type Registration } from "@/lib/registration";
import OperationForm from "./operation-form";

type Participant = Registration & { verifiedAt: number; lockedAt: number | null; googleLinked: 0 | 1 };
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
});

export default function ParticipantDirectory({ entries, today, canDelete, total, page, pages }: {
  entries: Participant[]; today: string; canDelete: boolean; total: number; page: number; pages: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [formTarget, setFormTarget] = useState<string | null>();
  const editing = entries.find(entry => entry.email === formTarget);
  // Reset uncontrolled inputs when the refreshed row arrives, even if the save result arrived first.
  const savedValues = editing && JSON.stringify(fields.map(({ name }) => editing[name]));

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
      <p className="admin-result-count">{total.toLocaleString("vi-VN")} tài khoản đã xác nhận email</p>
    </div>
    <section className="admin-directory-panel participant-directory" aria-label="Tài khoản người tham gia">
      {entries.length ? <table className="admin-directory-table participant-table" role="table" aria-label="Danh sách tài khoản người tham gia">
        <colgroup><col className="participant-account-col" /><col className="participant-contact-col" />
          <col className="participant-dates-col" /><col className="participant-status-col" /><col className="participant-actions-col" /></colgroup>
        <thead role="rowgroup"><tr role="row">{["Tài khoản", "Liên hệ", "Ngày sinh và xác nhận", "Trạng thái", "Thao tác"].map(label =>
          <th key={label} scope="col" role="columnheader">{label}</th>)}</tr></thead>
        <tbody role="rowgroup">{entries.map(entry => {
          const verifiedAt = new Date(entry.verifiedAt);
          return <tr key={entry.email} role="row">
            <th scope="row" role="rowheader" className="participant-account">
              <strong>{entry.lastName} {entry.firstName}</strong>
              <span className="participant-account-email">
                {entry.googleLinked === 1 && <Image src="/techfest/google-g.png" width={16} height={16} unoptimized
                  alt="Đã liên kết Google" title="Đã liên kết Google" />}
                {entry.email}
              </span>
            </th>
            <td role="cell"><dl className="participant-meta">
              <div><dt>Điện thoại</dt><dd>{entry.phone}</dd></div>
              <div><dt>Mã học sinh</dt><dd>{entry.studentId || "—"}</dd></div>
            </dl></td>
            <td role="cell"><dl className="participant-meta">
              <div><dt>Ngày sinh</dt><dd><time dateTime={entry.birthDate}>{entry.birthDate.split("-").reverse().join("/")}</time></dd></div>
              <div><dt>Xác nhận</dt><dd><time dateTime={verifiedAt.toISOString()}>{dateTime.format(verifiedAt)}</time></dd></div>
            </dl></td>
            <td role="cell"><span className="admin-status" data-active={!entry.lockedAt}>{entry.lockedAt ? "Đã khóa" : "Đang hoạt động"}</span></td>
            <td role="cell"><div className="admin-row-actions">
              <button className="festival-button outlined" type="button" onClick={() => open(entry.email)}><Pencil size={14} aria-hidden="true" /> Sửa</button>
              <OperationForm key={entry.lockedAt ? "unlock" : "lock"} module="participants"
                operation={entry.lockedAt ? "unlock" : "lock"} record={entry.email} label={entry.lockedAt ? "Mở khóa" : "Khóa"}
                buttonTone={entry.lockedAt ? "success" : "danger"}
                buttonIcon={entry.lockedAt ? <LockKeyholeOpen size={14} aria-hidden="true" /> : <LockKeyhole size={14} aria-hidden="true" />} />
              {canDelete && <OperationForm module="participants" operation="delete" record={entry.email} label="Xóa" buttonTone="danger"
                buttonIcon={<Trash2 size={14} aria-hidden="true" />}
                confirmation={{ message: `Xóa vĩnh viễn tài khoản ${entry.email} cùng các đơn đăng ký, lượt check-in và kết quả đánh giá gắn với tài khoản? Email và mã học sinh có thể dùng để đăng ký lại.`,
                  actionLabel: "Xóa vĩnh viễn" }} />}
            </div></td>
          </tr>;
        })}</tbody>
      </table> : <p className="admin-directory-empty">Chưa có tài khoản nào xác nhận email.</p>}
    </section>
    {pages > 1 && <nav className="participant-pagination" aria-label="Phân trang tài khoản người tham gia">
      {page > 1 && <Link className="festival-button outlined" prefetch={false} href={`${adminPath}?m=participants&trang=${page - 1}`}>
        <ChevronLeft size={16} aria-hidden="true" /> Trang trước
      </Link>}
      <span>Trang {page} / {pages}</span>
      {page < pages && <Link className="festival-button outlined" prefetch={false} href={`${adminPath}?m=participants&trang=${page + 1}`}>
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
