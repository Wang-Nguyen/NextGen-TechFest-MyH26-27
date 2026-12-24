"use client";

import { useActionState, useState } from "react";
import { securityAction } from "./account-actions";

export default function SecurityForm(){
  const [mode,setMode]=useState("backup");
  const [secret,setSecret]=useState("");
  const [message,submit,pending]=useActionState(securityAction,"");
  const rotate=mode==="rotate";
  function generate(){
    setSecret(Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[n&31]).join(""));
  }
  return <form className="personal-fields" action={submit}>
    <label>Bảo mật<select name="mode" value={mode} onChange={e=>{setMode(e.target.value);setSecret("");}}>
      <option value="backup">Tạo lại mã dự phòng</option>
      <option value="password">Đổi mật khẩu</option>
      <option value="rotate">Thay TOTP</option>
    </select></label>
    <label>Mật khẩu hiện tại<input required name="password" type="password" autoComplete="current-password"/></label>
    <label>Mã TOTP chưa dùng<input required name="code" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code"/></label>
    {mode==="password" && <>
      <label>Mật khẩu mới<input type="password" name="next" minLength={5} maxLength={128} required autoComplete="new-password"/></label>
      <label>Nhập lại mật khẩu mới<input type="password" name="confirm" required autoComplete="new-password"/></label>
    </>}
    {rotate && <>
      <button className="generate-key" type="button" onClick={generate}>Tạo khóa TOTP mới</button>
      {secret && <><small>Nhập khóa này vào ứng dụng xác thực theo thời gian.</small><code>{secret}</code>
        <input type="hidden" name="secret" value={secret}/>
        <label>Mã từ khóa mới<input required name="newCode" inputMode="numeric" pattern="[0-9]{6}"/></label></>}
    </>}
    <small>{mode==="backup"?"Mã mới thay thế mã cũ và chỉ hiển thị một lần.":"Thao tác này đăng xuất mọi thiết bị và hủy mã dự phòng cũ."}</small>
    <button className="admin-primary" disabled={pending || (rotate && !secret)}>{pending?"Đang xác nhận…":"Xác nhận"}</button>
    {message && <strong role="status">{message}</strong>}
  </form>;
}
