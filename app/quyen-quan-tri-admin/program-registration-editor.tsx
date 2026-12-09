"use client";

import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { isRegistrationQuestionType, maxRegistrationQuestionLength, maxRegistrationQuestions, type RegistrationQuestion, type RegistrationQuestionType } from "@/lib/program-editorial";
import { OperationField, OperationFieldError } from "./operation-field-error";

export default function ProgramRegistrationEditor({ initialMode, initialUrl, initialQuestions, questionTypes, contest }: {
  initialMode: string;
  initialUrl: string;
  initialQuestions: RegistrationQuestion[];
  questionTypes: Readonly<Record<RegistrationQuestionType, string>>;
  contest: boolean;
}) {
  const [mode, setMode] = useState(initialMode);
  const [url, setUrl] = useState(initialUrl);
  const [questions, setQuestions] = useState(() => initialQuestions.map((question, key) => ({ ...question, key })));
  const nextKey = useRef(questions.length);

  function update(key: number, changes: Partial<RegistrationQuestion>) {
    setQuestions(current => current.map(question => question.key === key ? { ...question, ...changes } : question));
  }

  return <div className="ops-registration-editor" data-registration-mode={mode}>
    <OperationField>
      <span>Hình thức đăng ký</span>
      <select name="registrationMode" value={mode} onChange={event => setMode(event.target.value)}>
        <option value="external">Dùng liên kết bên ngoài</option>
        <option value="internal">Tạo biểu mẫu trên TechFest</option>
      </select>
      <OperationFieldError name="registrationMode" />
    </OperationField>
    {mode === "external" ? <OperationField required={false}>
      <span>Liên kết đăng ký chính thức</span>
      <input type="url" name="registrationUrl" maxLength={1000} value={url} placeholder="https://"
        onChange={event => setUrl(event.target.value)} />
      <OperationFieldError name="registrationUrl" />
    </OperationField> : <div className="ops-registration-builder">
      <div className="admin-editor-heading">
        <h4>Câu hỏi đăng ký</h4>
        <button type="button" className="ops-add-row" disabled={questions.length >= maxRegistrationQuestions}
          onClick={() => {
            const key = nextKey.current++;
            setQuestions(current => [...current, { key, label: "", type: "text", required: true }]);
          }}><Plus size={17} aria-hidden="true" /> Thêm câu hỏi</button>
      </div>
      <p className="supporting">Biểu mẫu dùng họ tên và email từ tài khoản TechFest. Bạn có thể thêm câu hỏi riêng cho chương trình.</p>
      {contest && <p className="supporting">Hạng mục có hình thức theo đội sẽ tự có phần thông tin đội thi và danh sách thành viên.</p>}
      <input type="hidden" name="registrationQuestions"
        value={JSON.stringify(questions.map(({ label, type, required }) => ({ label, type, required })))} />
      <OperationFieldError name="registrationQuestions" />
      {questions.map((question, index) => <fieldset className="ops-registration-question" data-answer-type={question.type} key={question.key}>
        <legend>Câu hỏi {index + 1}</legend>
        <div className="ops-grid ops-grid-two">
          <OperationField>
            <span>Nội dung câu hỏi</span>
            <input required pattern={".*\\S.*"} maxLength={maxRegistrationQuestionLength} value={question.label}
              onChange={event => update(question.key, { label: event.target.value })} />
          </OperationField>
          <OperationField required={false}>
            <span>Loại câu trả lời</span>
            <select value={question.type} onChange={event => {
              const type = event.target.value;
              if (isRegistrationQuestionType(type)) update(question.key, { type });
            }}>
              {Object.entries(questionTypes).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
            </select>
          </OperationField>
        </div>
        <div className="ops-registration-question-actions">
          <label className="check-option"><input type="checkbox" checked={question.required}
            onChange={event => update(question.key, { required: event.target.checked })} />
            {question.type === "checkbox" ? "Bắt buộc tích" : "Bắt buộc trả lời"}
          </label>
          <button type="button" className="ops-remove" aria-label={`Xóa câu hỏi ${index + 1}`}
            onClick={() => setQuestions(current => current.filter(item => item.key !== question.key))}><Trash2 size={17} /></button>
        </div>
      </fieldset>)}
    </div>}
  </div>;
}
