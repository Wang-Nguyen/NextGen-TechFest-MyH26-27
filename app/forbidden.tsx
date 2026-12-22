import Link from "next/link";
import { adminPath } from "@/lib/admin-path";

export default function Forbidden() {
  return <main className="profile-page" style={{maxWidth:680,margin:"12vh auto",padding:"2rem"}}>
    <p>403 · NextGen TechFest</p>
    <h1>Không thể mở trang này</h1>
    <p role="alert">Bạn không có quyền truy cập mục này. Vui lòng liên hệ Quản trị viên nếu cần được phân công.</p>
    <Link className="festival-button filled" href={adminPath}>Về trang tổng quan</Link>
  </main>;
}
