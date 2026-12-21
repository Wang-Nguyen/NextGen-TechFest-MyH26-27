"use client";

import SecurityForm from "./security-form";
import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, CircleAlert, Eye, EyeOff, KeyRound, LockKeyhole, LogIn, UserRound } from "lucide-react";
import { login } from "./login-actions";

export default function AdminLoginForm({ preview }: { preview: boolean }) {
  const [visible, setVisible] = useState(false);
  const [username, setUsername] = useState("");
  const [error, submit, pending] = useActionState(login, "");
  const [recover,setRecover]=useState(false);
  if(recover) return <><SecurityForm recover/><button type="button" onClick={()=>setRecover(false)}>Quay lại đăng nhập</button></>;
  return <form action={submit} className="admin-totp login-fields" onSubmit={() => setVisible(false)}>
    {preview && <input type="hidden" name="preview" value="1"/>}
    <div>
      <label htmlFor="login-name">Tài khoản</label>
      <div className="login-input">
        <UserRound size={18} aria-hidden/>
        <input id="login-name" required name="username" autoComplete="username" maxLength={254}
          value={username} onChange={event=>setUsername(event.target.value)}
          autoCapitalize="none" spellCheck={false} placeholder="Nhập tên tài khoản"/>
      </div>
    </div>
    <div>
      <label htmlFor="login-password">Mật khẩu</label>
      <div className="login-input">
        <LockKeyhole size={18} aria-hidden/>
        <input id="login-password" name="password" type={visible?"text":"password"} required
          autoComplete="current-password" maxLength={128} placeholder="Nhập mật khẩu"/>
        <button type="button" aria-label={visible?"Ẩn mật khẩu":"Hiện mật khẩu"}
          onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
      </div>
    </div>
    <div>
      <label htmlFor="login-code">Mã TOTP</label>
      <div className="login-input">
        <KeyRound size={18} aria-hidden/>
        <input id="login-code" required name="code" autoComplete="one-time-code" inputMode="numeric"
          pattern="[0-9]{6}" maxLength={6} placeholder="000000" aria-describedby="login-code-hint"/>
      </div>
      <p id="login-code-hint">Nhập mã 6 số từ ứng dụng xác thực.</p>
    </div>
    <button type="button" onClick={()=>setRecover(true)}>Mất thiết bị TOTP?</button>
    {error && <p role="alert" className="form-error"><CircleAlert size={17} aria-hidden/>{error}</p>}
    <div className="login-actions">
      <Link className="admin-login-home" href="/" title="Trở lại trang chủ TechFest"><ArrowLeft size={17} aria-hidden/>Trở lại</Link>
      <button className="admin-primary" disabled={pending}><LogIn size={18} aria-hidden/>{pending?"Đang xác thực…":"Đăng nhập"}</button>
    </div>
  </form>;
}
