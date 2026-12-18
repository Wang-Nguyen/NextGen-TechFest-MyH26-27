"use client";

import { useActionState, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { activate } from "./login-actions";

export default function Enrollment({username}:{username:string}) {
  const [key,setKey]=useState("");
  const [error,action,pending]=useActionState(activate,"");
  function generate() {
    const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    setKey(Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>alphabet[byte&31]).join(""));
  }
  return <section className="mentor-section admin-enroll">
    <h2>Thiết lập TOTP cho quản trị viên chính</h2>
    {!key ? <button className="admin-primary" onClick={generate}><ShieldCheck size={17}/>Thiết lập TOTP</button> :
    <form className="admin-totp" action={action}>
      <p>Trong ứng dụng xác thực, thêm tài khoản <strong>{username}</strong> bằng khóa theo thời gian dưới đây. Lưu khóa ở nơi riêng tư trước khi xác nhận.</p>
      <code>{key}</code><input type="hidden" name="key" value={key}/>
      <label>Mã TOTP<input name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}/></label>
      <p>Sau khi xác nhận, Microsoft 365 sẽ ngừng hoạt động trên cổng quản trị. Lần sau, dùng tên tài khoản, mật khẩu và mã TOTP mới.</p>
      {error && <p role="alert">{error}</p>}
      <button className="admin-primary" disabled={pending}><ShieldCheck size={17}/>Xác nhận kích hoạt</button>
    </form>}
  </section>;
}
