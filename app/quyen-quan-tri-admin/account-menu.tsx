"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Bell, CircleUserRound, X } from "lucide-react";
import { accountSummary, inbox, saveContact } from "./account-actions";
import PhoneRecovery from "./phone-recovery";
import SecurityForm from "./security-form";

export default function AccountMenu({name,role}:{name:string;role:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [panel,setPanel]=useState<"profile"|"inbox">();
  const [profile,setProfile]=useState<Awaited<ReturnType<typeof accountSummary>>>();
  const [items,setItems]=useState<Awaited<ReturnType<typeof inbox>>>();
  const [error,setError]=useState(false);
  const [message,submit,pending]=useActionState(async(prev:string,data:FormData)=>{
    const result=await saveContact(prev,data);
    setProfile(await accountSummary());
    return result;
  },"");
  useEffect(()=>{
    const refresh=()=>{if(!document.hidden) void accountSummary().then(setProfile).catch(()=>setError(true));};
    refresh();
    const timer=setInterval(refresh,60000);
    return ()=>clearInterval(timer);
  },[]);
  async function load(mark?:string){
    setError(false);
    try {
      if(panel==="inbox" || mark) setItems(await inbox(mark));
      setProfile(await accountSummary());
    } catch { setError(true); }
  }
  function open(tab:"profile"|"inbox"){
    setPanel(tab);
    setItems(undefined);
    setError(false);
    dialog.current?.showModal();
    if(tab==="inbox") void inbox().then(setItems).catch(()=>setError(true));
    void accountSummary().then(setProfile).catch(()=>setError(true));
  }
  return <>
    <button className="admin-icon-button personal-bell" aria-label={`Thông báo, ${profile?.unread??0} chưa đọc`} onClick={()=>open("inbox")}>
      <Bell size={19}/>{!!profile?.unread && <b>{profile.unread>99?"99+":profile.unread}</b>}
    </button>
    <button className="personal-account" aria-label="Hồ sơ cá nhân" onClick={()=>open("profile")}>
      {profile?.avatar?<span style={{backgroundImage:`url(${profile.avatar})`}}/>:<CircleUserRound size={22}/>}
      <span className="admin-topbar-account"><span className="admin-user-text"><strong>{name}</strong><small>{role}</small></span></span>
    </button>
    <dialog className="personal-dialog" ref={dialog} aria-labelledby="personal-title" onClose={()=>setPanel(undefined)}>
      <header><h2 id="personal-title">{panel==="inbox"?"Thông báo":"Hồ sơ cá nhân"}</h2>
        <button className="admin-icon-button" aria-label="Đóng" onClick={()=>dialog.current?.close()}><X size={18}/></button>
      </header>
      {error && <button onClick={()=>load()}>Không tải được dữ liệu. Thử lại</button>}
      {panel==="inbox" && <>
        {!items ? !error && "Đang tải…" : !items.length ? "Chưa có thông báo." : <>
          <small>Hiển thị tối đa 50 thông báo, ưu tiên tin chưa đọc.</small>
          {!!profile?.unread && <button onClick={()=>load("all")}>Đánh dấu tất cả đã đọc</button>}
          {items.map(item=><article key={item.id}>
            <small>{new Date(item.created).toLocaleString("vi-VN")}</small>
            <p>{item.message}</p>
            {!item.seen && <button onClick={()=>load(item.id)}>Đánh dấu đã đọc</button>}
          </article>)}
        </>}
      </>}
      {panel==="profile" && profile && <>
        <strong>{name} · {role}</strong>
        <form className="personal-fields" action={submit} key={profile.email+profile.phone+profile.avatar}>
          <label>Email liên hệ<input type="email" maxLength={254} name="email" defaultValue={profile.email}/></label>
          <label>Điện thoại<input type="tel" maxLength={24} name="phone" defaultValue={profile.phone}/></label>
          <label>Ảnh đại diện (tối đa 700 KB)<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp"/></label>
          {profile.avatar && <label><input type="checkbox" name="remove"/> Xóa ảnh hiện tại</label>}
          <button className="admin-primary" disabled={pending}>Lưu hồ sơ</button>
          {message && <span role="status">{message}</span>}
        </form>
        {profile.recovery && <p>Số khôi phục · +84 ••••• {profile.recovery}</p>}
        {profile.recovery==="" && <PhoneRecovery link/>}
        {profile.staff && <SecurityForm/>}
      </>}
    </dialog>
  </>;
}
