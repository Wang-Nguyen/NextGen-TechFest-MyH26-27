"use client";

import { useState, useTransition } from "react";
import { linkRecoveryPhone, recoverPassword } from "./login-actions";

export default function PhoneRecovery({link=false}:{link?:boolean}) {
  const [step,setStep]=useState("send");
  const [phone,setPhone]=useState("");
  const [error,setError]=useState("");
  const [pending,start]=useTransition();
  if(step==="done") return <p role="status">Đã xác minh số khôi phục.</p>;
  return <form className="personal-fields phone-recovery" onSubmit={event=>{
    event.preventDefault();
    if(pending) return;
    const form=new FormData(event.currentTarget);
    form.set("step",step);
    setError("");
    start(async()=>{
      const message=link ? await linkRecoveryPhone(form) : await recoverPassword(step,form);
      if(message) setError(message);
      else setStep(step==="send"?"verify":link?"done":"password");
    });
  }}>
    {link ? <strong>Liên kết số khôi phục</strong> : <h1 id="admin-login-title">Đặt lại mật khẩu</h1>}
    <label>Số điện thoại
      <span className="staff-phone-input">
        <span>+84</span>
        <input type="tel" autoComplete="tel-national" name="phone" required pattern="[35789][0-9]{8}"
          readOnly={pending || step!=="send"} value={phone} placeholder="901234567"
          onChange={e=>setPhone(e.target.value.replace(/[\s().-]/g,"").replace(/^\+84/,"").replace(/^0/,""))}/>
      </span>
    </label>
    {step==="verify" && <>
      {!link && <small>Nếu số này đã liên kết với một tài khoản, bạn sẽ nhận được mã qua SMS.</small>}
      <label>Mã SMS<input autoComplete="one-time-code" required name="otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="Nhập 6 chữ số"/></label>
      {link && <label>Mã TOTP mới từ ứng dụng<input required name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}/></label>}
    </>}
    {step==="password" && <>
      <label>Mật khẩu mới<input type="password" name="next" autoComplete="new-password" minLength={5} maxLength={128} required/></label>
      <label>Nhập lại mật khẩu mới<input type="password" name="confirm" autoComplete="new-password" minLength={5} maxLength={128} required/></label>
    </>}
    {error && <span role="alert">{error}</span>}
    <button className="admin-primary" disabled={pending}>{pending?"Đang xử lý…":step==="send"?"Gửi mã SMS":step==="verify"?"Xác nhận mã":"Đổi mật khẩu và đăng nhập"}</button>
    {step!=="send" && <button type="button" disabled={pending} onClick={()=>{setError("");setStep("send");}}>Đổi số hoặc gửi lại mã</button>}
  </form>;
}
