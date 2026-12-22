"use client";

import { useState } from "react";
import type { Role } from "@/lib/admin-operations";
import { capabilities, configurable, scopeLabel, type Capability } from "@/lib/access-policy";
import OperationForm from "./operation-form";

export default function PermissionMatrix({ labels, restricted, editable }: {
  labels: Record<Role,string>; restricted:string[]; editable:boolean;
}) {
  const [q,setQ]=useState("");
  const names=Object.keys(labels) as Role[];
  const keys=(Object.keys(capabilities) as Capability[]).filter(k=>capabilities[k][0].toLowerCase().includes(q.trim().toLowerCase()));
  return <details className="ops-block permission-matrix">
    <summary>Ma trận phân quyền · 11 vai trò</summary>
    <p className="supporting">Chọn một ô có nút để thu hồi hoặc khôi phục quyền mặc định. Dấu gạch ngang biểu thị không có quyền. Phạm vi và điều kiện của từng hồ sơ vẫn được kiểm tra riêng.</p>
    <label className="ops-field">Tìm chức năng<input type="search" value={q} onChange={e=>setQ(e.target.value)}/></label>
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Ma trận phân quyền">
      <table><thead><tr><th scope="col">Chức năng</th>{names.map(r=><th key={r} scope="col">{labels[r]}</th>)}</tr></thead>
      <tbody>{keys.map(k=><tr key={k}><th scope="row">{capabilities[k][0]}</th>{names.map(r=>{
        const scope=scopeLabel(r,k);
        const off=restricted.includes(r+"/"+k);
        const label=off?"Đã thu hồi":scope;
        const mutable=editable && r!=="administrator" && r!=="super" && configurable.includes(k) && scope!=="—";
        return <td key={r}>{mutable ? <OperationForm module="staff" operation="policy" label={label} showCancel={false}
          confirmation={{message:(off?"Khôi phục":"Thu hồi")+" quyền “"+capabilities[k][0]+"” của nhóm "+labels[r]+"? Các phiên đăng nhập của nhóm này sẽ kết thúc.",actionLabel:"Xác nhận thay đổi"}}>
          <input type="hidden" name="role" value={r}/><input type="hidden" name="capability" value={k}/>
          <input type="hidden" name="change" value={off?"grant":"revoke"}/>
        </OperationForm>:label}</td>;
      })}</tr>)}</tbody></table>
    </div>
    {!keys.length && <p>Không tìm thấy chức năng phù hợp.</p>}
  </details>;
}
