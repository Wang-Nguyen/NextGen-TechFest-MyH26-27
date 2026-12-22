import { eligible } from "@/lib/access-policy";
import { hasAdminAccess, programTasks, roles, rows, workPermissions, workPrograms, workStaff, type Viewer, type Role } from "@/lib/admin-operations";
import OperationForm from "./operation-form";

const kinds: Record<string,string> = {events:"Ngày hội", contests:"Cuộc thi", tests:"Đánh giá năng lực"};
const statuses: Record<string,string> = {assigned:"Đã giao",submitted:"Chờ duyệt",returned:"Cần chỉnh sửa",approved:"Đã duyệt"};

export function WorkAccess({viewer,kind,program=""}:{viewer:Viewer;kind:string;program?:string}) {
  const staff = workStaff().filter(r=>r.id!==viewer.id && eligible(r.role as Role,"delegate"));
  const grants = program ? rows("SELECT staff,permission FROM ops_work_access WHERE kind=? AND program=?",kind,program) : [];
  return <div className="work-permissions">
    <input type="hidden" name="work-access-form" value="1"/>
    <p className="supporting">Quản trị viên có quyền cao nhất, tiếp theo là Super Admin. Hai vai trò này quản lý mọi chương trình. Quyền bên dưới chỉ áp dụng cho công việc của chương trình này.</p>
    {!staff.length && <p>Chưa có nhân sự khác đang hoạt động.</p>}
    {staff.map(person=><fieldset key={String(person.id)}>
      <legend>{person.label} · {person.username} · {roles[person.role as Role]}</legend>
      {["assign","approve"].map(permission=><label key={permission}>
        <input type="checkbox" name={"work-"+permission} value={String(person.id)}
          defaultChecked={grants.some(g=>g.staff===person.id && g.permission===permission)}/>
        {permission==="assign"?"Giao việc":"Duyệt công việc"}
      </label>)}
    </fieldset>)}
  </div>;
}

export default function ProgramWork({viewer,selected}:{viewer:Viewer;selected?:string}) {
  const programs=workPrograms(viewer);
  const key=(row:typeof programs[number])=>row.kind+"/"+row.id;
  const current=programs.find(p=>key(p)===selected) ?? programs[0];
  if(!current) return null;
  const kind=String(current.kind),program=String(current.id);
  const rights=workPermissions(viewer,kind,program);
  const tasks=programTasks(viewer,kind,program);
  const fields=<><input type="hidden" name="kind" value={kind}/><input type="hidden" name="program" value={program}/></>;
  return <section id="cong-viec" className="ops-block work-board" key={key(current)}>
    <h2>Công việc chương trình</h2>
    <form method="get" action="#cong-viec" className="work-picker">
      <label className="ops-field">Chương trình<select name="congViec" defaultValue={key(current)}>
        {programs.map(p=><option key={key(p)} value={key(p)}>{kinds[String(p.kind)]} · {p.title}{Number(p.mine)>0?" · "+p.mine+" việc cần làm":""}{Number(p.pending)>0?" · "+p.pending+" chờ duyệt":""}</option>)}
      </select></label>
      <button className="admin-primary">Xem công việc</button>
    </form>
    {hasAdminAccess(viewer) && <details><summary>Phân quyền công việc</summary>
      <OperationForm editorial module="content" operation="work-access" label="Lưu phân quyền" showCancel={false}>
        {fields}<WorkAccess viewer={viewer} kind={kind} program={program}/>
      </OperationForm>
    </details>}
    {rights.assign && <details><summary>Giao việc</summary>
      <OperationForm module="content" operation="work-assign" label="Giao việc" showCancel={false}>
        {fields}
        <label className="ops-field">Người thực hiện<select name="assignee" required defaultValue="">
          <option value="">Chọn nhân sự</option>
          {workStaff().map(p=><option key={String(p.id)} value={String(p.id)}>{p.label} · {p.username} · {roles[p.role as Role]}</option>)}
        </select></label>
        <label className="ops-field">Nội dung công việc<textarea name="task" required maxLength={500}/></label>
      </OperationForm>
    </details>}
    {!tasks.length && <p className="supporting">Chưa có công việc trong phạm vi của bạn.</p>}
    {tasks.map(task=><article key={String(task.id)}>
      <strong>{task.title}</strong>
      <p>{task.label || "Nhân sự không còn hoạt động"} · {statuses[String(task.status)]}</p>
      {!!task.result && <p>Kết quả đã gửi — {task.result}</p>}
      {!!task.feedback && <p>Yêu cầu chỉnh sửa — {task.feedback}</p>}
      {task.assignee===viewer.id && ["assigned","returned"].includes(String(task.status)) &&
        <OperationForm module="content" operation="work-submit" record={String(task.id)} label="Gửi duyệt" showCancel={false}>
          {fields}<label className="ops-field">Kết quả thực hiện<textarea name="result" defaultValue={String(task.result)} maxLength={2000} required/></label>
        </OperationForm>}
      {rights.approve && task.assignee!==viewer.id && task.status==="submitted" && <>
        <OperationForm module="content" operation="work-approve" record={String(task.id)} label="Duyệt công việc" showCancel={false}>
          {fields}<input type="hidden" name="updated" value={String(task.updated)}/>
        </OperationForm>
        <OperationForm module="content" operation="work-return" record={String(task.id)} label="Yêu cầu chỉnh sửa" showCancel={false}>
          {fields}<input type="hidden" name="updated" value={String(task.updated)}/>
          <label className="ops-field">Lý do trả lại<textarea name="feedback" required maxLength={1000}/></label>
        </OperationForm>
      </>}
    </article>)}
  </section>;
}
