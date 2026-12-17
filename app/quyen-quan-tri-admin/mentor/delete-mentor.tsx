"use client";

import { Trash2 } from "lucide-react";
import { save } from "./actions";

export function DeleteMentor({ id, name, booked }: { id: string; name: string; booked: boolean }) {
  const label = booked ? "Đã có lịch đăng ký. Bạn có thể ẩn hồ sơ trong mục sửa." : `Xóa ${name}`;
  return <form action={save} onSubmit={event => {
    if (!window.confirm(`Xóa hồ sơ ${name} và tất cả khung giờ trống? Bạn không thể hoàn tác thao tác này.`)) {
      event.preventDefault();
    }
  }}>
    <input type="hidden" name="id" value={id}/>
    <button name="action" value="delete" disabled={booked} aria-label={label} title={label}>
      <Trash2 size={17} aria-hidden="true"/>
    </button>
  </form>;
}
