"use client";

import { MapPinPlus, UserRoundPlus } from "lucide-react";
import { useState, type ReactNode } from "react";

export default function ZoneTools({ create, assign, assigning }: {
  create: ReactNode; assign: ReactNode; assigning: boolean;
}) {
  const [active, setActive] = useState(assigning ? 1 : 0);
  const tabs = [
    { label: "Thông tin vùng mới", icon: MapPinPlus, panel: create },
    { label: "Gán tài khoản vào vùng", icon: UserRoundPlus, panel: assign },
  ];
  return <div className="zone-editor">
    <div role="tablist" aria-label="Quản lý vùng" className="zone-tabs">
      {tabs.map(({ label, icon: Icon }, index) => <button key={label} id={"zone-tab-"+index}
        role="tab" type="button" aria-selected={active === index} tabIndex={active === index ? 0 : -1}
        aria-controls={"zone-panel-"+index} onClick={() => setActive(index)}
        onKeyDown={event => {
          if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - index;
          setActive(next);
          document.getElementById("zone-tab-"+next)?.focus();
        }}>
        <Icon size={18} aria-hidden />{label}
      </button>)}
    </div>
    {tabs.map(({label, panel}, index) => <div key={label} role="tabpanel" id={"zone-panel-"+index}
      aria-labelledby={"zone-tab-"+index} hidden={active !== index}>{panel}</div>)}
  </div>;
}
