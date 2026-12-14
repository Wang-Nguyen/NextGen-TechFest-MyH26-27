import "../../online-assessment.css";

export default function LoadingAssessment() {
  return <main className="festival-page assessment-player" data-theme="assessment">
    <section className="container" role="status" aria-busy="true">
      <p>Đang tải bài đánh giá…</p>
      <div className="assessment-player-grid" aria-hidden="true">
        <div className="tile assessment-skeleton" /><div className="tile assessment-skeleton" />
      </div>
    </section>
  </main>;
}
