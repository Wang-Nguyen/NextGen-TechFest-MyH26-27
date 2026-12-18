"use client";

import { useEffect, useRef, useState } from "react";
import { ConfirmationDialog } from "./delete-dialog";

type Prompt = {
  kind: "confirm" | "discard" | "delete";
  title: string;
  message: string;
  actionLabel: string;
  resume: () => void;
};

export default function DiscardGuard() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const approved = useRef<Element | null>(null);

  useEffect(() => {
    if (prompt) dialog.current?.showModal();
  }, [prompt]);

  useEffect(() => {
    const forms = "form.ops-form, .ml-modal form, form.mentor-form, form.xp-stack";
    function replay(target: Element, action: () => void) {
      if (!target.isConnected) return;
      approved.current = target;
      try { action(); } finally { approved.current = null; }
    }
    function submit(event: SubmitEvent) {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || approved.current === form) return;
      const button = event.submitter;
      const action = button?.dataset.confirmSave || form.dataset.confirmSave;
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      const remove = button?.dataset.confirmDelete !== undefined;
      const otherChanges = form.closest(".mentor-route")?.querySelectorAll("form[data-unsaved]");
      const warning = Array.from(otherChanges ?? []).some(other => other !== form)
        ? " Các thay đổi chưa lưu ở phần khác có thể bị mất." : "";
      setPrompt({
        kind: remove ? "delete" : "confirm",
        title: action + "?",
        message: (button?.dataset.confirmMessage || "Bạn có muốn lưu những thông tin vừa nhập?") + warning,
        actionLabel: remove ? "Xác nhận xóa" : button?.dataset.confirmLabel || "Xác nhận lưu",
        resume: () => replay(form, () => form.requestSubmit(button)),
      });
    }
    function reset(event: Event) {
      if (event.target instanceof HTMLFormElement) delete event.target.dataset.unsaved;
    }
    function changed(event: Event) {
      if (!(event.target instanceof Element) || event.target.closest('input[type="search"], .ops-picker-dialog')) return;
      const form = event.target.closest<HTMLElement>(forms);
      if (form) form.dataset.unsaved = "true";
    }
    function ask(event: Event, scope: Element, resume: () => void, back?: HTMLElement) {
      const dirty = scope.matches("form[data-unsaved]") ? [scope] : Array.from(scope.querySelectorAll("form[data-unsaved]"))
        .filter(form => !form.closest("dialog:not([open])"));
      if (!dirty.length && !back) return;
      event.preventDefault();
      event.stopPropagation();
      const resetFields = back?.matches('button[type="reset"]');
      const title = resetFields ? "Hủy nhập khung giờ?" : "Xác nhận trở lại";
      const message = resetFields ? "Thông tin khung giờ đang nhập sẽ được xóa. Hồ sơ Mentor vẫn được giữ nguyên." :
        dirty.length ? "Những thay đổi chưa lưu sẽ bị mất nếu bạn thoát." :
          back?.title ? back.title + "?" : "Bạn có muốn trở lại?";
      setPrompt({
        kind: dirty.length ? "discard" : "confirm",
        title: dirty.length && !resetFields ? "Bỏ thay đổi và thoát?" : title,
        message,
        actionLabel: resetFields ? "Xác nhận hủy" : dirty.length ? "Bỏ thay đổi" : "Xác nhận trở lại",
        resume: () => {
          dirty.forEach(form => form.removeAttribute("data-unsaved"));
          resume();
        },
      });
    }
    function click(event: MouseEvent) {
      if (!(event.target instanceof Element) || event.target.closest(".delete-dialog")) return;
      const control = event.target.closest<HTMLElement>("button, a");
      if (control && control === approved.current) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (!control) {
        if (event.target instanceof HTMLDialogElement && event.target.matches(".ml-modal")) {
          const modal = event.target;
          const rect = modal.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)
            ask(event, modal, () => modal.querySelector<HTMLButtonElement>(".admin-dialog-heading button")?.click());
        }
        return;
      }
      const modal = control.closest("dialog");
      const name = control.getAttribute("aria-label") || control.textContent?.trim() || "";
      const back = control.matches(".ops-back-action, .ops-program-back, .admin-login-home") || name === "Hủy chỉnh sửa";
      if (!back && !control.matches(".article-editor-breadcrumb a") &&
          !/^(Hủy|Hủy chỉnh sửa|Thoát|Đóng|Đóng biểu mẫu|Đóng cửa sổ|Đóng chi tiết|Về danh sách|Về danh sách bài viết)$/.test(name)) return;
      const scope = modal ?? (control.tagName === "A" ? null : control.closest("form")) ?? control.closest("main");
      if (scope) ask(event, scope, () => replay(control, () => control.click()), back ? control : undefined);
    }
    function escape(event: Event) {
      const modal = event.target;
      if (!(modal instanceof HTMLDialogElement) || !modal.matches(".admin-staff-dialog")) return;
      ask(event, modal, () => {
        const close = modal.querySelector<HTMLButtonElement>(".admin-dialog-heading button");
        if (close) close.click();
        else modal.close();
      });
    }
    document.addEventListener("submit", submit, true);
    document.addEventListener("reset", reset, true);
    document.addEventListener("input", changed, true);
    document.addEventListener("change", changed, true);
    document.addEventListener("click", click, true);
    document.addEventListener("cancel", escape, true);
    return () => {
      document.removeEventListener("submit", submit, true);
      document.removeEventListener("reset", reset, true);
      document.removeEventListener("input", changed, true);
      document.removeEventListener("change", changed, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("cancel", escape, true);
    };
  }, []);
  return prompt && <ConfirmationDialog kind={prompt.kind} dialog={dialog} title={prompt.title}
    message={prompt.message} actionLabel={prompt.actionLabel}
    onCancel={() => setPrompt(null)}
    onConfirm={() => { setPrompt(null); prompt.resume(); }} />;
}
