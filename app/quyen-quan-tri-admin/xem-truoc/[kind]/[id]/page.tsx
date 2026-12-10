import { adminPath } from "@/lib/admin-path";
import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { adminViewer, programPreview } from "@/lib/admin-operations";
import { editorialData } from "@/lib/program-editorial";
import { adminCookieName } from "@/lib/store";
import { ContestProgram, EventProgram } from "../../../../program-details";

export const metadata = { title: "Xem trước chương trình" };

export default async function PreviewPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) notFound();
  const record = programPreview(viewer, kind, id);
  if (!record) notFound();
  const contest = kind === "cuoc-thi";
  const url = editorialData(record.details).coverUrl;
  const coverSrc = url?.startsWith("/media-chuong-trinh/")
    ? `${adminPath}/xem-truoc/anh/` + url.slice("/media-chuong-trinh/".length) +
      "?" + new URLSearchParams({ loai: kind, "chuong-trinh": id })
    : url;
  return <main>
    <div className="ops-preview-bar">
      <div className="container"><strong>Bản xem trước nội bộ</strong>
        <Link className="festival-button outlined admin-button-refined" href={`${adminPath}/chuong-trinh/${kind}/${encodeURIComponent(id)}`}>
          <ArrowLeft size={16} aria-hidden="true" /> Quay lại quản lý
        </Link>
      </div>
    </div>
    {contest ? <ContestProgram record={record} coverSrc={coverSrc} preview /> : <EventProgram record={record} coverSrc={coverSrc} />}
  </main>;
}
