"use client";

import { useEffect, useRef } from "react";
import { ConfirmationDialog } from "./delete-dialog";

export default function DiscardGuard() {
  const dialog = useRef<HTMLDialogElement>(null);
  const proceed = useRef<(() => void) | null>(null);

  useEffect(() => {
    const forms = "form.ops-form, .ml-modal form";
    function changed(event: Event) {
      if (!(event.target instanceof Element) || event.target.closest('input[type="search"], .ops-picker-dialog')) return;
      const form = event.target.closest<HTMLElement>(forms);
      if (form) form.dataset.unsaved = "true";
    }
    function ask(event: Event, scope: Element, resume: () => void) {
      const dirty = scope.matches("form[data-unsaved]") ? [scope] : Array.from(scope.querySelectorAll("form[data-unsaved]"))
        .filter(form => !form.closest("dialog:not([open])"));
      if (!dirty.length || !dialog.current) return;
      event.preventDefault();
      event.stopPropagation();
      proceed.current = () => {
        dirty.forEach(form => form.removeAttribute("data-unsaved"));
        resume();
      };
      dialog.current.showModal();
    }
    function click(event: MouseEvent) {
      if (!(event.target instanceof Element) || event.target.closest(".delete-dialog")) return;
      const control = event.target.closest<HTMLElement>("button, a");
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
      if (!control.matches(".ops-back-action, .ops-program-back, .article-editor-breadcrumb a") &&
          !/^(Hủy|Hủy chỉnh sửa|Thoát|Đóng|Đóng biểu mẫu|Đóng cửa sổ|Đóng chi tiết|Về danh sách|Về danh sách bài viết)$/.test(name)) return;
      const scope = modal ?? control.closest("form") ?? control.closest(".admin-content");
      if (scope) ask(event, scope, () => control.click());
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
    document.addEventListener("input", changed, true);
    document.addEventListener("change", changed, true);
    document.addEventListener("click", click, true);
    document.addEventListener("cancel", escape, true);
    return () => {
      document.removeEventListener("input", changed, true);
      document.removeEventListener("change", changed, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("cancel", escape, true);
    };
  }, []);
  return <ConfirmationDialog kind="discard" dialog={dialog} title="Bỏ thay đổi và thoát?"
    message="Những thay đổi chưa lưu sẽ bị mất nếu bạn thoát."
    onCancel={() => { proceed.current = null; }}
    onConfirm={() => { const resume = proceed.current; proceed.current = null; resume?.(); }} />;
}
