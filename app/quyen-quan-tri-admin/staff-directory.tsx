"use client";

import { Check, ChevronDown, Copy, KeyRound, Link2, LockKeyhole, LockKeyholeOpen, Pencil, Plus, Search, ShieldCheck, Trash2, UsersRound, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { allScope } from "@/lib/admin-scope";
import { paginate } from "@/lib/admin-pagination";
import OperationForm from "./operation-form";
import { OperationField, OperationFieldError } from "./operation-field-error";
import { PaginationControls } from "./paginated-list";

export type StaffAccount = {
  id: string;
  name: string;
  username: string;
  role: string;
  scope: string;
  status: "active" | "pending" | "locked";
  operation?: "approve" | "disable" | "enable";
  edit?: ReactNode;
  needsKey?: boolean;
  needsPassword?: boolean;
  signInLink?: string;
};

const statusLabels = { active: "Đang hoạt động", pending: "Chờ duyệt", locked: "Đã khóa" };
const operationLabels = { approve: "Duyệt tài khoản", disable: "Khóa tài khoản", enable: "Mở khóa tài khoản" };

type Option = { value: string; label: string };
export function StaffScopeFields({ roles, sites, schools, defaultRole, defaultScope = "", roleLocked = false }: {
  roles: Option[]; sites: Option[]; schools: Option[]; defaultRole?: string; defaultScope?: string; roleLocked?: boolean;
}) {
  const [role, setRole] = useState(defaultRole ?? roles[0]?.value ?? "");
  const [scope, setScope] = useState(defaultScope);
  const hasLocationScope = role === "school" || ["coordinator", "checkin", "mentor"].includes(role);
  const choices = role === "school" ? schools : ["coordinator", "checkin", "mentor"].includes(role) ? sites : [];
  const legacy = hasLocationScope && scope !== allScope && scope && scope === defaultScope && role === defaultRole &&
    !choices.some(item => item.value === scope);
  const legacyAll = hasLocationScope && scope === allScope && defaultScope === allScope && role === defaultRole;
  return <>
    {!roleLocked && <OperationField required><span>Vai trò</span>
      <select name="role" required value={role} onChange={event => {
        const next = event.target.value;
        setRole(next);
        setScope(next === defaultRole ? defaultScope : "");
      }}>
        {roles.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      <OperationFieldError name="role" />
    </OperationField>}
    {hasLocationScope ? <OperationField required><span>Phạm vi</span>
      <select name="scope" value={scope} required onChange={event => setScope(event.target.value)}>
        <option value="" disabled>Chọn phạm vi</option>
        {legacyAll && <option value={allScope}>Toàn hệ thống (hiện tại)</option>}
        {legacy && <option value={defaultScope}>Phạm vi hiện tại</option>}
        {choices.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      <OperationFieldError name="scope" />
    </OperationField> : <input type="hidden" name="scope" value="" />}
  </>;
}

export function StaffTotpField({ editing=false }:{editing?:boolean}) {
  const input = useRef<HTMLInputElement>(null);
  function generate() {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    if (!input.current) return;
    input.current.value = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => alphabet[byte & 31]).join("");
    input.current.select();
  }
  return <div className="ops-field">
    <label htmlFor={editing?"edit-totp-secret":"staff-totp-secret"}>{editing?"Khóa TOTP mới (để trống nếu giữ nguyên)":"Khóa TOTP"}</label>
    <input ref={input} id={editing?"edit-totp-secret":"staff-totp-secret"} required={!editing} name="totpSecret" maxLength={128} autoComplete="off" spellCheck={false} />
    <button className="festival-button outlined admin-button-refined" type="button" onClick={generate}>
      <KeyRound size={16} aria-hidden="true" /> Tạo khóa TOTP
    </button>
    <small>Lưu khóa trước khi gửi. Người nhận nhập khóa vào ứng dụng xác thực để lấy mã 6 số.</small>
    <OperationFieldError name="totpSecret" />
  </div>;
}

const fold = (value: string) => value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");

function SchoolLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const address = useRef<HTMLInputElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      address.current?.select();
    }
  }
  return <details className="admin-school-link">
    <summary className="festival-button outlined admin-button-refined"><Link2 size={16} aria-hidden="true" /> Link đăng nhập riêng</summary>
    <input type="url" aria-label="Link đăng nhập đại diện trường" ref={address} value={url} readOnly onFocus={event => event.currentTarget.select()} />
    <button type="button" className="festival-button outlined admin-button-compact" onClick={copy}>
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {copied ? "Đã sao chép" : "Sao chép link"}
    </button>
  </details>;
}

export default function StaffDirectory({ accounts, roleLabels, children }: {
  accounts: StaffAccount[];
  roleLabels: Record<string, string>;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [requestedPage, setRequestedPage] = useState(1);
  const [editingId, setEditingId] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const editDialog = useRef<HTMLDialogElement>(null);
  const editing = accounts.find(account => account.id === editingId);
  const term = fold(query.trim());
  const results = accounts.filter(account =>
    (!role || account.role === role) &&
    (!term || fold([account.name, account.username, account.scope].join(" ")).includes(term))
  );
  const resultPage = paginate(results, requestedPage);

  return <>
    <section className="admin-page-intro ops-module-intro" data-color="violet">
      <div className="admin-intro-copy">
        <span className="admin-intro-icon"><UsersRound size={22} aria-hidden="true" /></span>
        <div><h1>Quản lý tài khoản quản trị</h1>
          <p className="supporting">Cấp tài khoản và phân quyền cho nhân sự TechFest.</p></div>
      </div>
      <button type="button" className="admin-primary" onClick={() => dialog.current?.showModal()}>
        <Plus size={19} aria-hidden="true" />Thêm tài khoản
      </button>
    </section>
    <div className="admin-directory-toolbar admin-staff-filters">
      <label className="admin-directory-input">
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Tìm tài khoản" placeholder="Tìm tên, tài khoản, phạm vi…" value={query} onChange={event => {
          setQuery(event.target.value);
          setRequestedPage(1);
        }} />
      </label>
      <label className="admin-directory-input admin-role-filter">
        <ShieldCheck size={18} aria-hidden="true" />
        <select aria-label="Lọc vai trò" value={role} onChange={event => {
          setRole(event.target.value);
          setRequestedPage(1);
        }}>
          <option value="">Tất cả vai trò</option>
          {Object.entries(roleLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <ChevronDown className="admin-select-chevron" size={16} aria-hidden="true" />
      </label>
      <p className="admin-result-count" role="status">Hiển thị <strong>{results.length}/{accounts.length}</strong> tài khoản</p>
    </div>
    <section className="admin-directory-panel" aria-label="Nhân sự đã cấp quyền">
      <div className="table-scroll" role="region" aria-label="Danh sách tài khoản quản trị" tabIndex={0}>
        <table className="admin-directory-table">
          <thead><tr>{["Nhân sự", "Tên đăng nhập", "Vai trò", "Phạm vi", "Trạng thái", "Thao tác"].map(heading =>
            <th key={heading} scope="col">{heading}</th>
          )}</tr></thead>
          <tbody>{resultPage.items.map(account => <tr key={account.id}>
            <td><div className="admin-account-cell">
              <span className="admin-avatar" aria-hidden="true">{Array.from(account.name.trim())[0]?.toUpperCase() || "T"}</span>
              <strong>{account.name}</strong>
            </div></td>
            <td>{account.username}{account.needsPassword && <><br/><small>Cần cấp mật khẩu</small></>}{account.needsKey && <><br/><small>Cần cấp khóa TOTP</small></>}</td>
            <td><span className="admin-role-badge" data-role={account.role}>{roleLabels[account.role]}</span></td>
            <td>{account.scope}</td>
            <td><span className="admin-status" data-active={account.status === "active"} data-program-state={account.status === "pending" ? "review" : undefined}>{statusLabels[account.status]}</span></td>
            <td>
              {account.signInLink && <SchoolLink url={account.signInLink} />}
              <div className="admin-row-actions">
                {account.edit && <button className="festival-button outlined" type="button" onClick={() => {
                  setEditingId(account.id);
                  editDialog.current?.showModal();
                }}><Pencil size={15} aria-hidden="true" /> Sửa</button>}
                {account.operation &&
                  <OperationForm key={account.operation} module="staff" operation={account.operation} record={account.id}
                    label={operationLabels[account.operation]} buttonTone={account.operation === "disable" ? "danger" : "success"}
                    buttonIcon={account.operation === "disable" ? <LockKeyhole size={15} aria-hidden="true" /> :
                      account.operation === "enable" ? <LockKeyholeOpen size={15} aria-hidden="true" /> : <ShieldCheck size={15} aria-hidden="true" />} />}
                {account.edit && <OperationForm module="staff" operation="delete" record={account.id} label="Xóa" buttonTone="danger" buttonIcon={<Trash2 size={15} aria-hidden="true" />}
                  confirmation={{ message: `Xóa tài khoản “${account.username}” và kết thúc các phiên đăng nhập của tài khoản này?`, actionLabel: "Xóa tài khoản" }} />}
                {!account.signInLink && !account.operation && !account.edit && "—"}
              </div>
            </td>
          </tr>)}</tbody>
        </table>
      </div>
      <PaginationControls page={resultPage.page} pages={resultPage.pages} total={resultPage.total}
        label="tài khoản quản trị" onPageChange={setRequestedPage} />
      {results.length === 0 && <p className="admin-directory-empty">Không tìm thấy tài khoản phù hợp.</p>}
    </section>
    <dialog ref={dialog} className="admin-staff-dialog" aria-labelledby="admin-add-title">
      <div className="admin-dialog-heading">
        <h2 id="admin-add-title">Thêm tài khoản quản trị</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng biểu mẫu" onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
    <dialog ref={editDialog} className="admin-staff-dialog" aria-labelledby="admin-edit-title" onClose={() => setEditingId(undefined)}>
      <div className="admin-dialog-heading">
        <h2 id="admin-edit-title">Sửa tài khoản quản trị</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng biểu mẫu" onClick={() => editDialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {editing && <div key={editing.id}>{editing.edit}</div>}
    </dialog>
  </>;
}
