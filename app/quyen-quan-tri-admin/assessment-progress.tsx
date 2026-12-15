"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileText, Info, Monitor, Search, X } from "lucide-react";
import AssessmentTable from "./assessment-table";
import AssessmentSelect from "./assessment-select";
import OperationForm from "./operation-form";
import { OperationField, OperationFieldError } from "./operation-field-error";

type Member = { id: string; code: string; site: string; digital: string; career: string };
type Track = "digital" | "career";

function ProgressStatus({ value }: { value: string }) {
  return <span className="admin-status" data-program-state={value === "done" ? "active" : value === "paper" ? "review" : undefined}>
    {value === "done" ? "Hoàn tất" : value === "paper" ? "Phiếu giấy chờ nhập" : "Chưa ghi nhận"}
  </span>;
}

export default function AssessmentProgress({ members }: { members: Member[] }) {
  const [search, setSearch] = useState("");
  const [memberId, setMemberId] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const member = members.find(item => item.id === memberId);
  const query = search.trim().toLocaleLowerCase("vi");
  const filtered = members.filter(item => `${item.code} ${item.site}`.toLocaleLowerCase("vi").includes(query));
  const close = () => dialog.current?.close();

  return <>
    {members.length > 0 && <div className="assessment-roster-tools">
      <label className="admin-directory-input"><Search size={17} aria-hidden />
        <input type="search" aria-label="Tìm mã tham gia hoặc điểm tổ chức" placeholder="Tìm mã tham gia hoặc điểm tổ chức"
          value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <span aria-live="polite">{filtered.length} người đã check-in</span>
    </div>}
    <AssessmentTable key={query} label="Ghi nhận bài đánh giá" className="assessment-roster-table"
      columns={["STT", "Mã tham gia", "Điểm tổ chức", "Năng lực số", "Nghề nghiệp", "Thao tác"]}
      empty={query ? "Không tìm thấy mã tham gia hoặc điểm tổ chức phù hợp." : "Chưa có người check-in tại điểm tổ chức."}>
      {filtered.map((item, index) => <tr key={item.id}>
        <td>{index + 1}</td><td><strong>{item.code}</strong></td><td>{item.site}</td>
        <td><ProgressStatus value={item.digital} /></td><td><ProgressStatus value={item.career} /></td>
        <td>{item.digital === "done" && item.career === "done"
          ? <span className="assessment-complete"><CheckCircle2 size={16} aria-hidden />Đã ghi nhận</span>
          : <button type="button" className="festival-button outlined admin-button-compact" aria-haspopup="dialog"
              onClick={() => { setMemberId(item.id); dialog.current?.showModal(); }}>Ghi nhận</button>}</td>
      </tr>)}
    </AssessmentTable>
    <dialog className="admin-staff-dialog assessment-progress-dialog" ref={dialog} aria-label="Ghi nhận bài đánh giá"
      onClose={() => setMemberId("")}>
      <div className="admin-dialog-heading"><h2>Ghi nhận bài đánh giá</h2>
        <button className="admin-icon-button" aria-label="Đóng" onClick={close}><X size={19} aria-hidden /></button>
      </div>
      {member && <ProgressForm key={member.id} member={member} close={close} />}
    </dialog>
  </>;
}

function ProgressForm({ member, close }: { member: Member; close: () => void }) {
  const [track, setTrack] = useState<Track>(member.digital === "done" ? "career" : "digital");
  const [source, setSource] = useState("paper");
  const [paperDone, setPaperDone] = useState(false);
  const [score, setScore] = useState("");
  const [answers, setAnswers] = useState("");
  const pendingPaper = member[track] === "paper";
  const done = source === "device" || pendingPaper || paperDone;
  const lines = answers.trim() ? answers.trim().split(/\r?\n/).map(line => line.trim()) : [];
  const count = lines.filter(Boolean).length;
  const invalidLine = lines.findIndex(line => !line || line.length > 300);
  const careerPaper = track === "career" && done && source === "paper";

  return <div className="assessment-progress-form">
    <p className="supporting"><strong>{member.code}</strong> · {member.site}</p>
    <OperationForm module="tests" operation="progress" label="Lưu" editorial cancelLabel="Hủy"
      onSuccess={close} submitDisabled={member[track] === "done" || (careerPaper && (count !== 12 || invalidLine >= 0))}>
      <input type="hidden" name="member" value={member.id} />
      <OperationFieldError name="member" />
      <div className="ops-grid">
        <OperationField><span>Bài đánh giá</span>
          <AssessmentSelect name="track" value={track} onChange={event => setTrack(event.target.value as Track)}>
            <option value="digital" disabled={member.digital === "done"}>Năng lực số{member.digital === "done" && " · Đã hoàn tất"}</option>
            <option value="career" disabled={member.career === "done"}>Nghề nghiệp{member.career === "done" && " · Đã hoàn tất"}</option>
          </AssessmentSelect>
        </OperationField>
        <fieldset className="progress-source">
          <legend>Nguồn bài làm</legend>
          {[{ value: "paper", label: "Phiếu giấy", Icon: FileText }, { value: "device", label: "Thiết bị", Icon: Monitor }].map(({ value, label, Icon }) =>
            <label key={value}><input type="radio" name="source" value={value} checked={source === value} onChange={() => setSource(value)} />
              <Icon size={17} aria-hidden />{label}</label>)}
        </fieldset>
        <OperationField><span>Trạng thái</span>
          <AssessmentSelect name="status" value={done ? "done" : "paper"} onChange={event => setPaperDone(event.target.value === "done")}>
            <option value="paper" disabled={source === "device" || pendingPaper}>Phiếu giấy chờ nhập</option>
            <option value="done">Hoàn tất</option>
          </AssessmentSelect>
        </OperationField>
      </div>
      {done && track === "digital" && <OperationField className="progress-score"><span>Điểm năng lực số</span>
        <input name="score" type="number" min={0} max={100} step={1} required placeholder="Nhập điểm từ 0 đến 100"
          value={score} onChange={event => setScore(event.target.value)} />
        <OperationFieldError name="score" />
      </OperationField>}
      {careerPaper && <OperationField className="progress-answers">
        <span>Câu trả lời trên phiếu giấy <small aria-live="polite">{count}/12 câu</small></span>
        <textarea name="careerAnswers" rows={6} maxLength={3700} required value={answers}
          onChange={event => setAnswers(event.target.value)} placeholder="Nhập 12 câu trả lời theo thứ tự, mỗi câu một dòng." />
        {invalidLine >= 0 || count > 12 ? <small className="ops-field-error" role="alert">
          {invalidLine >= 0 ? `Kiểm tra dòng ${invalidLine + 1}. Mỗi dòng cần từ 1 đến 300 ký tự.` : "Chỉ nhập 12 câu trả lời."}
        </small> : <small>Mỗi dòng một câu trả lời, tối đa 300 ký tự.</small>}
        <OperationFieldError name="careerAnswers" />
      </OperationField>}
      <p className="progress-note"><Info size={17} aria-hidden />
        {!done ? "Phiếu giấy chờ nhập chưa được tính là hoàn tất. Bạn có thể nhập kết quả sau." :
          "Sau khi lưu, bài đã hoàn tất sẽ được khóa. Hãy kiểm tra mã tham gia và kết quả trước khi lưu."}
      </p>
    </OperationForm>
  </div>;
}
