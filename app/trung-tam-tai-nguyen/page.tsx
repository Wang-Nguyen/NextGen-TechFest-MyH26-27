import { publicSeo } from "@/lib/public-seo";
import { Download } from "lucide-react";
import { libraryFiles } from "@/lib/admin-operations";
import { articleLibraryImagePath } from "@/lib/article-document";
import { InteriorHero } from "../festival-ui";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: "Trung tâm tài nguyên", ...publicSeo("/trung-tam-tai-nguyen","Trung tâm tài nguyên") }; }

export default function Resources() {
  const files = libraryFiles(true);
  return <main className="festival-page" data-theme="assessment">
    <InteriorHero category="TechFest" title="Trung tâm tài nguyên" description="Hình ảnh, tài liệu và video từ Ban tổ chức." image="maker" />
    <section className="section container file-directory">
      {files.length === 0 && <p>Chưa có tài nguyên.</p>}
      {files.map(file => <div className="file-row" key={file.id}>
        <a className="file-name" href={articleLibraryImagePath + file.id}>{file.name} ({file.format})</a>
        <a className="festival-button outlined" download href={articleLibraryImagePath + file.id + "?download=1"}>
          <Download size={16} aria-hidden="true" />Tải xuống
        </a>
      </div>)}
    </section>
  </main>;
}
