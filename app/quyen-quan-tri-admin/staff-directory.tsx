"use client";

import { sendStaffCode } from "./operations-actions";
import QRCode from "qrcode";
import { CircleAlert } from "lucide-react";
import { Eye, EyeOff, QrCode, UserPlus, Check, ChevronDown, Copy, KeyRound, Link2, LockKeyhole, LockKeyholeOpen, Pencil, Plus, Search, ShieldCheck, Trash2, UsersRound, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { paginate } from "@/lib/admin-pagination";
import OperationForm from "./operation-form";
import { OperationField, OperationFieldError } from "./operation-field-error";
import { PaginationControls } from "./paginated-list";

export type StaffAccount = {
  id: string;
  name: string;
  username: string;
  email?: string;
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
const operationLabels = { approve: "Duyệt tài khoản", disable: "Khóa", enable: "Mở khóa" };

type Option = { value: string; label: string };
export function StaffScopeFields({ units, unit, roles, defaultRole, defaultScope = "", roleLocked = false, initialRole }: {
  units: Option[]; unit?: string; roles: Option[]; initialRole?:string; defaultRole?: string; defaultScope?: string; roleLocked?: boolean;
}) {
  const [role,setRole]=useState(defaultRole ?? initialRole);
  const selectedUnits = unit ? unit.split(",").filter(Boolean) : [];
  const retired=defaultRole && !roles.some(item=>item.value===defaultRole);
  return <>
    {defaultRole && <input type="hidden" name="originalScope" value={defaultScope} />}
    {!roleLocked && <OperationField required className="staff-role-field"><span>Vai trò</span>
      <select name="role" required onChange={event=>setRole(event.target.value)} defaultValue={retired ? "" : defaultRole ?? initialRole}>
        {retired && <option value="" disabled>Chọn vai trò mới</option>}
        {roles.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      <OperationFieldError name="role" />
    </OperationField>}
    {!roleLocked && <OperationField required={false} className="staff-unit-field"><span>Đơn vị</span>
      <select name="staffUnit" multiple={role==="super"} disabled={role==="super"} defaultValue={role==="super" ? [] : selectedUnits.slice(0,1)} key={role+":"+unit} aria-describedby="staff-unit-help">
        {role!=="super" && units.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      <small id="staff-unit-help">Có thể chọn nhiều đơn vị. Tài khoản chỉ truy cập các đơn vị đã chọn.</small>
      <OperationFieldError name="staffUnit" />
    </OperationField>}
  </>;
}

export function StaffAccountForm({record,children}:{record?:string;children:ReactNode}) {
  const container=useRef<HTMLDivElement>(null);
  return <div ref={container}>
    <OperationForm module="staff" operation={record?"edit":"add"} record={record}
      label={record?"Lưu thay đổi":"Tạo tài khoản"} cancelLabel="Trở lại" editorial
      confirmation={!record ? {message:"Bạn đã lưu khóa TOTP để cấp cho người dùng chưa?",actionLabel:"Xác nhận tạo"} : undefined}
      onSuccess={()=>container.current?.closest("dialog")?.close("saved")}>
      {children}
    </OperationForm>
  </div>;
}

export function OwnerFields({label,username,min,max}:{label:string;username:string;min:number;max:number}) {
  const [password,setPassword]=useState(false);
  const [totp,setTotp]=useState(false);
  return <div className="owner-fields">
    <div className="owner-identity">
      <div className="owner-account">
        <span aria-hidden>{username.charAt(0)}</span>
        <div><small>Tên đăng nhập</small><strong>{username}</strong></div>
        <input type="hidden" name="username" value={username}/>
      </div>
      <OperationField><span>Tên hiển thị</span>
        <input name="label" required maxLength={160} defaultValue={label}/>
      </OperationField>
    </div>
    <div className="owner-section">
      <button type="button" role="switch" className="owner-toggle" aria-checked={password}
        onClick={()=>setPassword(!password)}>
        <LockKeyhole size={18} aria-hidden/>Đổi mật khẩu<span aria-hidden/>
      </button>
      {password && <div className="owner-pair">
        <StaffPassword required min={min} max={max} label="Mật khẩu mới"/>
        <StaffPassword required min={min} max={max} name="confirmPassword" label="Nhập lại mật khẩu mới" hint="Nhập lại mật khẩu"/>
      </div>}
    </div>
    <div className="owner-section">
      <button type="button" role="switch" className="owner-toggle" aria-checked={totp}
        onClick={()=>setTotp(!totp)}>
        <ShieldCheck size={19} aria-hidden/>Đổi khóa TOTP<span aria-hidden/>
      </button>
      {totp && <StaffTotpField editing owner/>}
    </div>
    {(password||totp) && <section className="owner-verify">
      <h3><KeyRound size={17} aria-hidden/>Xác minh danh tính</h3>
      <div className="owner-pair">
        <StaffPassword required max={max} name="currentPassword" label="Mật khẩu hiện tại" hint="Nhập mật khẩu hiện tại"/>
        <OperationField><span>Mã TOTP hiện tại</span>
          <input name="currentCode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="off" placeholder="6 số chưa sử dụng"/>
        </OperationField>
      </div>
      <p>Sau khi lưu, các phiên đăng nhập khác sẽ kết thúc.</p>
    </section>}
  </div>;
}

export function StaffPhone() {
  const id=useId();
  const [phone,setPhone]=useState("");
  const [sending,setSending]=useState(false);
  const [sent,setSent]=useState(false);
  const [error,setError]=useState("");
  const code=useRef<HTMLInputElement>(null);
  async function send() {
    setSending(true);
    setError("");
    try {
      const message=await sendStaffCode(phone);
      if (message) setError(message);
      else {
        setSent(true);
        if (code.current) {
          code.current.value="";
          code.current.focus();
        }
      }
    } catch { setError("Không gửi được mã. Vui lòng thử lại."); }
    finally { setSending(false); }
  }
  return <>
    <div className="ops-field">
      <label htmlFor={id}>Số điện thoại</label>
      <div className="staff-sms-line">
        <div className="staff-phone-input">
          <span id={id+"-prefix"}>+84</span>
          <input id={id} aria-describedby={id+"-prefix"} name="phone" type="tel" autoComplete="tel-national" required pattern="[35789][0-9]{8}"
          placeholder="901234567" value={phone} readOnly={sending} onChange={e=>{
            setPhone(e.target.value.replace(/[\s().-]/g,"").replace(/^\+84/,"").replace(/^0/,""));
            setSent(false);
            setError("");
            if (code.current) code.current.value="";
          }}/>
        </div>
        <button type="button" className="festival-button outlined" disabled={sending || !/^[35789]\d{8}$/.test(phone)} onClick={send}>
          {sending?"Đang gửi…":sent?"Gửi lại":"Gửi mã"}
        </button>
      </div>
      {error && <small role="alert" className="ops-field-error">{error}</small>}
    </div>
    <OperationField className="staff-sms-code">
      <span>Mã xác minh SMS</span>
      <input ref={code} required name="otp" inputMode="numeric" autoComplete="one-time-code"
        maxLength={6} pattern="[0-9]{6}" placeholder="Nhập 6 chữ số"/>
      {sent && <small role="status">Đã gửi mã qua SMS. Mã có hiệu lực tối đa 10 phút.</small>}
      <OperationFieldError name="otp"/>
    </OperationField>
  </>;
}

export function StaffPassword({required,min,max,label,name="password",hint}:{required:boolean;min?:number;max:number;label?:string;name?:string;hint?:string}) {
  const [visible,setVisible]=useState(false);
  const id=useId();
  return <div className="ops-field staff-password">
    <label htmlFor={id}>{label ?? (required?"Mật khẩu":"Mật khẩu mới")}</label>
    <div>
      <input id={id} required={required} type={visible?"text":"password"} name={name} autoComplete={name==="currentPassword"?"current-password":"new-password"}
        minLength={min} maxLength={max} placeholder={hint ?? (required?`Ít nhất ${min} ký tự`:"Để trống nếu giữ nguyên")}/>
      <button type="button" aria-label={(visible?"Ẩn ":"Hiện ")+(label?.toLowerCase()??"mật khẩu")} onClick={()=>setVisible(!visible)}>
        {visible?<EyeOff size={17}/>:<Eye size={17}/>}
      </button>
    </div>
    <OperationFieldError name={name}/>
  </div>;
}

export function StaffTotpField({ editing=false,required=true,owner=false }:{editing?:boolean;required?:boolean;owner?:boolean}) {
  const input=useRef<HTMLInputElement>(null);
  const qr=useRef<HTMLCanvasElement>(null);
  const [key,setKey]=useState("");
  const [feedback,setFeedback]=useState("");
  const [showQr,setShowQr]=useState(false);
  const id=useId();
  const secret=key.trim().toUpperCase().replace(/=+$/,"");
  const valid=/^[A-Z2-7]{32,128}$/.test(secret);
  function update(value:string) {
    setKey(value);
    setFeedback("");
    setShowQr(false);
  }
  function generate() {
    const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    update(Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>alphabet[byte&31]).join(""));
    if(input.current?.form) input.current.form.dataset.unsaved="true";
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setFeedback("Đã sao chép khóa.");
    } catch {
      input.current?.select();
      setFeedback("Chọn Sao chép trên thiết bị để lưu khóa.");
    }
  }
  function toggleQr(){
    if(showQr) return setShowQr(false);
    const username=String(new FormData(input.current!.form!).get("username")??"").trim();
    if(!username) return setFeedback("Nhập tên đăng nhập trước khi tạo mã QR.");
    const uri="otpauth://totp/TechFest:"+encodeURIComponent(username)+"?secret="+secret+"&issuer=TechFest";
    QRCode.toCanvas(qr.current!,uri,{width:204,margin:4},error=>{
      setFeedback(error?"Không tạo được mã QR. Hãy nhập khóa thủ công.":"");
      setShowQr(!error);
    });
  }
  return <section className="staff-key" aria-labelledby={id+"-heading"}>
    <div className="staff-key-heading">
      <h3 id={id+"-heading"}><ShieldCheck size={19} aria-hidden/>{owner?"Khóa TOTP mới":"Xác thực TOTP"}</h3>
      <button type="button" className="staff-generate" onClick={generate}><KeyRound size={16} aria-hidden/>{key?"Tạo lại":"Tạo khóa TOTP"}</button>
    </div>
    <div className="ops-field">
      <label htmlFor={id} className="staff-hidden-label">{editing?"Khóa TOTP mới":"Khóa TOTP"}</label>
      <div className="staff-key-input">
        <input ref={input} id={id} required={required} name="totpSecret" value={key} onChange={event=>update(event.target.value)}
          maxLength={128} autoComplete="off" spellCheck={false} placeholder={required?"Nhập khóa TOTP":"Giữ khóa hiện tại"} />
        <button type="button" disabled={!valid} aria-label="Sao chép khóa" title="Sao chép khóa" onClick={copy}><Copy size={17}/></button>
        <button type="button" disabled={!valid} aria-expanded={showQr} aria-label={showQr?"Ẩn mã QR":"Xem mã QR"} title="Mã QR" onClick={toggleQr}><QrCode size={18}/></button>
      </div>
      <OperationFieldError name="totpSecret" />
    </div>
    <canvas hidden={!showQr} ref={qr} aria-label="Mã QR thiết lập TOTP"/>
    {owner && <OperationField><span>Mã TOTP từ khóa mới</span>
      <input key={secret} name="newCode" required inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" maxLength={6} placeholder="6 số từ ứng dụng xác thực"/>
    </OperationField>}
    <p role="status">{feedback || (owner?"Thêm khóa mới vào ứng dụng và giữ khóa cũ đến khi lưu thành công.":showQr?"Quét mã bằng ứng dụng xác thực trước khi lưu.":"Lưu khóa hoặc quét QR trước khi xác nhận. Khóa chỉ hiện một lần.")}</p>
  </section>;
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

export default function StaffDirectory({ accounts, roleLabels, children, viewerId }: {
  viewerId: string;
  accounts: StaffAccount[];
  roleLabels: Record<string, string>;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [state,setState]=useState("");
  const [area,setArea]=useState("");
  const [requestedPage, setRequestedPage] = useState(1);
  const [editingId, setEditingId] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const editDialog = useRef<HTMLDialogElement>(null);
  const [revision,setRevision]=useState(0);
  const [notice,setNotice]=useState<{ok:boolean; message:string}>();
  function closed(modal:HTMLDialogElement,editing:boolean){
    if(!modal.open && modal.returnValue==="saved") {
      setNotice({ok:true,message:editing?"Đã cập nhật tài khoản.":"Đã tạo tài khoản quản trị."});
      modal.returnValue="";
    }
    if(editing) setEditingId(undefined);
    else setRevision(n=>n+1);
  }
  const editing = accounts.find(account => account.id === editingId);
  const term = fold(query.trim());
  const results = accounts.filter(account =>
    (!role || account.role === role) && (!state || account.status===state) && (!area || account.scope===area) &&
    (!term || fold([account.name, account.username, account.email, account.scope].join(" ")).includes(term))
  );
  const resultPage = paginate(results, requestedPage);

  return <>
    <section className="admin-page-intro ops-module-intro" data-color="violet">
      <div className="admin-intro-copy">
        <span className="admin-intro-icon"><UsersRound size={22} aria-hidden="true" /></span>
        <div><h1>Quản lý tài khoản quản trị</h1></div>
      </div>
      {children && <button type="button" className="admin-primary" onClick={() => {setNotice(undefined);dialog.current?.showModal();}}>
        <Plus size={19} aria-hidden="true" />Thêm tài khoản
      </button>}
    </section>
    {notice?.message && <div className={`staff-notice ${notice.ok ? "staff-success" : "staff-error"}`}>
      {notice.ok ? <Check size={20} aria-hidden /> : <CircleAlert size={20} aria-hidden />}
      <span role={notice.ok ? "status" : "alert"}>{notice.message}</span>
      <button type="button" aria-label="Đóng thông báo" onClick={()=>setNotice(undefined)}><X size={17} aria-hidden /></button>
    </div>}
    <div className="staff-extra-filters">
      <label className="ops-field">Trạng thái<span className="ops-select-control"><select value={state} onChange={e=>{setState(e.target.value);setRequestedPage(1);}}>
        <option value="">Tất cả trạng thái</option>
        {Object.entries(statusLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select><ChevronDown size={16} aria-hidden="true" /></span></label>
      <label className="ops-field">Phạm vi quản lý<span className="ops-select-control"><select value={area} onChange={e=>{setArea(e.target.value);setRequestedPage(1);}}>
        <option value="">Tất cả phạm vi</option>
        {[...new Set(accounts.map(r=>r.scope))].map(value=><option key={value}>{value}</option>)}
      </select><ChevronDown size={16} aria-hidden="true" /></span></label>
    </div>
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
          {Object.entries(roleLabels).filter(([,label])=>label!=="Đã ngừng sử dụng").map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <ChevronDown className="admin-select-chevron" size={16} aria-hidden="true" />
      </label>
      <p className="admin-result-count" role="status">Hiển thị <strong>{results.length}/{accounts.length}</strong> tài khoản</p>
    </div>
    <section className="admin-directory-panel" aria-label="Nhân sự đã cấp quyền">
      <div className="table-scroll" role="region" aria-label="Danh sách tài khoản quản trị" tabIndex={0}>
        <table className="admin-directory-table">
          <thead><tr>{["STT", "Nhân sự", "Vai trò", "Phạm vi", "Trạng thái", "Thao tác"].map(heading =>
            <th key={heading} scope="col">{heading}</th>
          )}</tr></thead>
          <tbody>{resultPage.items.map(account => <tr key={account.id}>
            <td>{results.indexOf(account)+1}</td>
            <td><div className="admin-account-cell">
              <span className="admin-avatar" aria-hidden="true">{Array.from(account.name.trim())[0]?.toUpperCase() || "T"}</span>
              <span><strong>{account.name}</strong>{account.id===viewerId && <><br/><small>Tài khoản của bạn</small></>}{account.email && <><br/><small>{account.email}</small></>}{account.needsPassword && <><br/><small>Cần cấp mật khẩu</small></>}{account.needsKey && <><br/><small>Cần cấp khóa TOTP</small></>}</span>
            </div></td>
            <td><span className="admin-role-badge" data-role={account.role}>{roleLabels[account.role]}</span></td>
            <td><div className="admin-unit-chips">{account.scope.split(",").map(unit => <span className="admin-unit-chip" key={unit.trim()}>{unit.trim()}</span>)}</div></td>
            <td><span className="admin-status" data-active={account.status === "active"} data-program-state={account.status === "pending" ? "review" : undefined}>{statusLabels[account.status]}</span></td>
            <td>
              {account.signInLink && <SchoolLink url={account.signInLink} />}
              <div className="admin-row-actions">
                {account.edit && <button className="festival-button outlined" type="button" onClick={() => {
                  setNotice(undefined);setEditingId(account.id);
                  editDialog.current?.showModal();
                }}><Pencil size={15} aria-hidden="true" /> Sửa</button>}
                {account.operation &&
                  <OperationForm key={account.operation} module="staff" operation={account.operation} record={account.id} onResult={setNotice}
                    label={operationLabels[account.operation]} buttonTone={account.operation === "disable" ? "danger" : "success"}
                    buttonIcon={account.operation === "disable" ? <LockKeyhole size={15} aria-hidden="true" /> :
                      account.operation === "enable" ? <LockKeyholeOpen size={15} aria-hidden="true" /> : <ShieldCheck size={15} aria-hidden="true" />} />}
                {account.id!==viewerId && account.id!=="administrator" && account.edit && <OperationForm module="staff" operation="delete" record={account.id} label="Xóa" buttonTone="danger" buttonIcon={<Trash2 size={15} aria-hidden="true" />}
                  onResult={setNotice} confirmation={{ message: `Xóa tài khoản “${account.name}” và kết thúc các phiên đăng nhập của tài khoản này?`, actionLabel: "Xóa tài khoản" }} />}
                {!account.signInLink && !account.operation && !account.edit && "Chỉ xem"}
              </div>
            </td>
          </tr>)}</tbody>
        </table>
      </div>
      <PaginationControls page={resultPage.page} pages={resultPage.pages} total={resultPage.total}
        label="tài khoản quản trị" onPageChange={setRequestedPage} />
      {results.length === 0 && <p className="admin-directory-empty">Không tìm thấy tài khoản phù hợp.</p>}
    </section>
    {children && <dialog ref={dialog} className="admin-staff-dialog staff-editor" aria-labelledby="admin-add-title" onClose={e=>{if(e.target===e.currentTarget) closed(e.currentTarget,false);}}>
      <div className="admin-dialog-heading">
        <h2 id="admin-add-title"><UserPlus aria-hidden/>Thêm tài khoản quản trị</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng biểu mẫu" onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div key={revision}>{children}</div>
    </dialog>}
    <dialog ref={editDialog} className="admin-staff-dialog staff-editor" aria-labelledby="admin-edit-title" onClose={e=>{if(e.target===e.currentTarget) closed(e.currentTarget,true);}}>
      <div className="admin-dialog-heading">
        <h2 id="admin-edit-title"><Pencil aria-hidden/>Sửa tài khoản quản trị</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng biểu mẫu" onClick={() => editDialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {editing && <div key={editing.id}>{editing.edit}</div>}
    </dialog>
  </>;
}
