"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import OperationForm from "./operation-form";
import { PaginatedTable } from "./paginated-list";

type NewsRow = { id: string; label: string; selectable?: boolean; articleCount?: number; cells: ReactNode };

export default function NewsSelectionTable({ label, className, columns, rows, empty, filters, heading, itemName = "bài viết", operation }: {
  label: string;
  className: string;
  columns: string[];
  rows: NewsRow[];
  empty: ReactNode;
  filters?: ReactNode;
  heading?: ReactNode;
  itemName?: "danh mục" | "bài viết";
  operation?: "category-delete-many" | "delete-many";
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const header = useRef<HTMLInputElement>(null);
  const mobileHeader = useRef<HTMLInputElement>(null);
  const allowed = rows.filter(row => row.selectable !== false).map(row => row.id);
  const checkedIds = new Set(checked);
  const selected = allowed.filter(id => checkedIds.has(id));
  const selectedIds = new Set(selected);
  const selectedRows = rows.filter(row => selectedIds.has(row.id));
  const populated = selectedRows.filter(row => row.articleCount);
  const categoryWarning = populated.map(row => `Hiện danh mục “${row.label}” đang có ${row.articleCount} bài viết.`).join(" ");
  const categoryQuestion = selected.length === 1 && populated.length
    ? "Bạn có chắc chắn muốn xóa danh mục này không?"
    : `Xóa ${selected.length} danh mục đã chọn?`;
  const allSelected = allowed.length > 0 && selected.length === allowed.length;
  const partiallySelected = selected.length > 0 && !allSelected;

  useEffect(() => {
    if (header.current) header.current.indeterminate = partiallySelected;
    if (mobileHeader.current) mobileHeader.current.indeterminate = partiallySelected;
  }, [partiallySelected]);

  const toggleAll = () => setChecked(allSelected ? [] : allowed);
  return <div className="news-selection-panel">
    {filters && <div className="news-selection-toolbar">
      {heading ?? filters}
      {operation && allowed.length > 0 ? <div className="news-selection-actions">
        <label className="news-selection-mobile"><input ref={mobileHeader} type="checkbox" checked={allSelected}
          onChange={toggleAll} /> Chọn tất cả</label>
        <span aria-live="polite">Đã chọn {selected.length} / {allowed.length} {itemName}</span>
        <OperationForm module="content" operation={operation} label="Xóa mục đã chọn" showCancel={false} iconOnly
          submitDisabled={selected.length === 0} onSuccess={() => setChecked([])}
          buttonTone="danger" buttonIcon={<Trash2 size={16} aria-hidden="true" />}
          confirmation={{
            message: operation === "category-delete-many"
              ? `${categoryWarning} ${categoryQuestion} Các bài viết vẫn được giữ lại.`.trim()
              : `Xóa vĩnh viễn ${selected.length} bài viết đã chọn?`,
            actionLabel: "Xác nhận xóa",
          }}>
          {selected.map(id => <input key={id} type="hidden" name="selectedId" value={id} />)}
        </OperationForm>
      </div> : <span className="admin-result-count" role="status">{rows.length} {itemName}</span>}
    </div>}
    {heading && filters}
    <PaginatedTable pageSize={itemName === "danh mục" ? 12 : undefined} label={label} tableLabel={label} tableRole="table" tableClassName={`news-selection-table ${className}`}
      headers={<tr>
        {operation && <th scope="col" className="news-select-cell" aria-label="Chọn mục">{allowed.length > 0 &&
          <input ref={header} type="checkbox" aria-label="Chọn tất cả kết quả" checked={allSelected} onChange={toggleAll} />}</th>}
        <th scope="col" className="news-number-cell">STT</th>
        {columns.map(heading => <th key={heading} scope="col">{heading}</th>)}
      </tr>}>
      {rows.length ? rows.map((row, index) => <tr key={row.id} role="row" data-selected={selectedIds.has(row.id) || undefined}>
        {operation && <td className="news-select-cell" role="cell">
          {row.selectable !== false && <input type="checkbox" aria-label={`Chọn ${row.label}`}
            checked={selectedIds.has(row.id)} onChange={event => {
              const checked = event.currentTarget.checked;
              setChecked(previous => checked ? [...previous, row.id] : previous.filter(id => id !== row.id));
            }} />}
        </td>}
        <td className="news-number-cell" role="cell">{index + 1}</td>
        {row.cells}
      </tr>) : <tr className="news-table-empty"><td colSpan={columns.length + (operation ? 2 : 1)}>{empty}</td></tr>}
    </PaginatedTable>
  </div>;
}
