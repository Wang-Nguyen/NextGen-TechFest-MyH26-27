import { programUnits, canManageWorkAccess, workAccessAccounts, workAccessSnapshot, programTasks, roles, workPermissions, workStaff, type Viewer, type Role, type workPrograms } from "@/lib/admin-operations";
import { ChevronDown, ListChecks, ShieldCheck, UserPlus } from "lucide-react";
import OperationForm from "./operation-form";
import WorkPeople from "./work-people";

const statuses: Record<string,string> = {assigned:"Đã giao",submitted:"Chờ duyệt",returned:"Cần chỉnh sửa",approved:"Đã duyệt"};

function people(accounts: ReturnType<typeof workStaff>) {
  return accounts.map(person => ({
    id: String(person.id), name: String(person.label),
    detail: [person.username, roles[person.role as Role], person.zone_label].filter(Boolean).join(" · "),
  }));
}

export function ProgramUnitField({viewer}:{viewer:Viewer}) {
  const units=programUnits(viewer);
  if (!units.length) return null;
  return <label className="ops-field">Đơn vị quản lý
    <select name="programUnit" defaultValue={viewer.role==="administrator" ? String(units[0].id) : ""}>
      {viewer.role==="super" && <option value="">Không giới hạn theo đơn vị</option>}
      {units.map(unit=><option key={String(unit.id)} value={String(unit.id)}>{unit.label}</option>)}
    </select>
  </label>;
}

export function WorkAccess({ viewer, snapshot }: { viewer: Viewer; snapshot?: string }) {
  const saved = snapshot ? JSON.parse(snapshot) : undefined;
  const staff = people(workAccessAccounts(viewer,saved?.kind,saved?.program).filter(p => p.role !== "super"));
  const grants: [string,string][] = saved?.grants ?? [];
  const initial = (role: string) => grants.filter(([permission]) => permission === role).map(([,id]) => id);
  return <div className="work-permissions">
    {snapshot === undefined ? <input type="hidden" name="work-access-form" value="1"/> :
      <input type="hidden" name="snapshot" value={snapshot}/>}
    {snapshot===undefined && <ProgramUnitField viewer={viewer}/>}
    <p className="supporting">Quyền chỉ áp dụng cho chương trình này.</p>
    <div className="work-roles">
      <WorkPeople label="Giao việc" name="work-assign" people={staff} initial={initial("assign")}
        description="Chọn nhân sự thực hiện và theo dõi công việc đã giao." />
      <WorkPeople label="Duyệt công việc" name="work-approve" people={staff} initial={initial("approve")}
        description="Kiểm tra kết quả, duyệt hoặc yêu cầu chỉnh sửa. Không tự duyệt việc của mình." />
    </div>
  </div>;
}

export default function ProgramWork({viewer,current}:{viewer:Viewer;current:ReturnType<typeof workPrograms>[number]}) {
  const kind = String(current.kind), program = String(current.id);
  const rights = workPermissions(viewer,kind,program);
  const tasks = programTasks(viewer,kind,program);
  const snapshot = canManageWorkAccess(viewer) ? workAccessSnapshot(viewer,kind,program) : undefined;
  const fields = <><input type="hidden" name="kind" value={kind}/><input type="hidden" name="program" value={program}/></>;
  return <section className="ops-block work-board">
    <h2><ListChecks size={20} aria-hidden /> Công việc</h2>
    {kind === "events" && <p>{String(current.day).split("-").reverse().join("/")} · {current.venue}</p>}
    {snapshot !== undefined && <details>
      <summary><ShieldCheck aria-hidden size={20} />Phân quyền công việc<ChevronDown aria-hidden size={16} /></summary>
      <OperationForm module="content" operation="work-permissions" label="Lưu phân quyền" showCancel={false}>
        {fields}<WorkAccess key={snapshot} viewer={viewer} snapshot={snapshot} />
      </OperationForm>
    </details>}
    {rights.assign && <details><summary><UserPlus aria-hidden size={20} />Giao việc<ChevronDown aria-hidden size={16} /></summary>
      <OperationForm module="content" operation="work-assign" label="Giao việc" showCancel={false}>
        {fields}
        <WorkPeople label="Người thực hiện" description="Chọn một người chịu trách nhiệm cho công việc này."
          name="assignee" people={people(workStaff(viewer,kind,program))} single />
        <label className="ops-field">Nội dung công việc<textarea name="task" required maxLength={500}/></label>
      </OperationForm>
    </details>}
    {!tasks.length && <p className="ops-empty">Chưa có công việc trong phạm vi của bạn.</p>}
    {tasks.map(task=><article key={String(task.id)}>
      <div className="work-task-header"><strong>{task.title}</strong>
        <span className="work-status" data-state={task.status}>{statuses[String(task.status)]}</span>
      </div>
      <p>Người thực hiện · {task.label || "Nhân sự không còn hoạt động"}</p>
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
