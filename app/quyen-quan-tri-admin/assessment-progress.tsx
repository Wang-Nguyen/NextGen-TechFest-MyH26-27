"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardList, FileText, Info, Monitor } from "lucide-react";
import AssessmentSelect from "./assessment-select";
import OperationForm from "./operation-form";
import { OperationField, OperationFieldError } from "./operation-field-error";

type Member = { id: string; label: string; digital: string; career: string };
type Track = "digital" | "career";

export default function AssessmentProgress({ members }: { members: Member[] }) {
  const [memberId, setMemberId] = useState("");
  const [track, setTrack] = useState<Track>("digital");
  const [source, setSource] = useState("paper");
  const [paperDone, setPaperDone] = useState(false);
  const [score, setScore] = useState("");
  const [answers, setAnswers] = useState("");
  const member = members.find(item => item.id === memberId);
  const pendingPaper = member?.[track] === "paper";
  const done = source === "device" || pendingPaper || paperDone;
  const lines = answers.trim() ? answers.trim().split(/\r?\n/).map(line => line.trim()) : [];
  const count = lines.filter(Boolean).length;
  const invalidLine = lines.findIndex(line => !line || line.length > 300);
  const careerPaper = track === "career" && done && source === "paper";
  const available = members.filter(item => item.digital !== "done" || item.career !== "done");

  function selectMember(id: string) {
    const next = members.find(item => item.id === id);
    setMemberId(id);
    if (next && !memberId) {
      if (next[track] === "done") setTrack(track === "digital" ? "career" : "digital");
      return;
    }
    setTrack(next?.digital === "done" ? "career" : "digital");
    setSource("paper");
    setPaperDone(false);
    setScore("");
    setAnswers("");
  }

  if (!available.length) return <p className="progress-note" role="status">
    {members.length ? <CheckCircle2 size={18} aria-hidden /> : <ClipboardList size={18} aria-hidden />}
    {members.length ? "Tất cả người đã check-in đều hoàn tất cả hai bài đánh giá." :
      "Chưa có người check-in tại điểm. Sau khi check-in, bạn có thể chọn mã tham gia để ghi nhận bài đánh giá."}
  </p>;

  return <div className="assessment-progress-form">
    <OperationForm module="tests" operation="progress" label="Lưu" editorial cancelLabel="Đặt lại"
      onSuccess={() => selectMember("")} onCancel={() => selectMember("")}
      submitDisabled={!member || member[track] === "done" || (careerPaper && (count !== 12 || invalidLine >= 0))}>
      <div className="ops-grid ops-grid-two">
        <OperationField><span>Người đã check-in</span>
          <AssessmentSelect name="member" value={memberId} required onChange={event => selectMember(event.target.value)}>
            <option value="" disabled>Chọn mã tham gia và điểm tổ chức</option>
            {available.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </AssessmentSelect>
          <OperationFieldError name="member" />
        </OperationField>
        <OperationField><span>Bài đánh giá</span>
          <AssessmentSelect name="track" value={track} onChange={event => setTrack(event.target.value as Track)}>
            <option value="digital" disabled={member?.digital === "done"}>Năng lực số{member?.digital === "done" && " · Đã hoàn tất"}</option>
            <option value="career" disabled={member?.career === "done"}>Nghề nghiệp{member?.career === "done" && " · Đã hoàn tất"}</option>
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
