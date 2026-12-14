"use client";

import Link from "next/link";

export default function AssessmentLoadError({ reset }: { reset: () => void }) {
  return <main className="festival-page assessment-player" data-theme="assessment">
    <section className="container">
      <div className="tile">
        <h1>Chưa tải được bài đánh giá</h1>
        <p>Kiểm tra kết nối rồi thử tải lại để tiếp tục.</p>
        <div className="action-row">
          <button type="button" className="festival-button filled" onClick={reset}>Thử tải lại</button>
          <Link className="festival-button outlined" href="/tai-khoan#hanh-trinh-danh-gia">Về hồ sơ năng lực</Link>
        </div>
      </div>
    </section>
  </main>;
}
