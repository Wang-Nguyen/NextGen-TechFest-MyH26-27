"use client";

import { MapPinPlus, UserRoundPlus, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

export default function ZoneTools({ create, assign }: { create: ReactNode; assign?: ReactNode }) {
  const [active, setActive] = useState<"create" | "assign" | null>(null);
  const id = useId();
  return <>
    <div className="zone-tools">
      <button className="admin-primary" type="button" aria-controls={id+"-create"} aria-expanded={active === "create"}
        onClick={() => setActive(active === "create" ? null : "create")}>
        <MapPinPlus size={18} aria-hidden />Tạo vùng quản lý
      </button>
      {assign && <button className="zone-secondary" type="button" aria-controls={id+"-assign"} aria-expanded={active === "assign"}
        onClick={() => setActive(active === "assign" ? null : "assign")}>
        <UserRoundPlus size={18} aria-hidden />Gán tài khoản vào vùng
      </button>}
    </div>
    {(["create","assign"] as const).map(key => <div key={key} className="zone-tool-panel" id={id+"-"+key} hidden={active !== key}>
      <div className="zone-tool-heading">
        <strong>{key === "create" ? "Thông tin vùng mới" : "Phân công phụ trách"}</strong>
        <button type="button" className="admin-icon-button" aria-label="Đóng" onClick={() => setActive(null)}><X size={16} aria-hidden /></button>
      </div>
      {key === "create" ? create : assign}
    </div>)}
  </>;
}
