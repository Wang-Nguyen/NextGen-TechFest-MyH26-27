import { UserRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accessContext, type AccessQuery } from "@/lib/access-context";
import { currentParticipant } from "@/lib/participant-access";
import { continueRegistration } from "../actions";
import AccountAuthLayout from "../account-auth-layout";
import AccessContextFields from "../access-context-fields";
import "./google-sign-in.css";

export const metadata = { title: "Đăng nhập TechFest" };

export default async function Login({ searchParams }: { searchParams: Promise<AccessQuery & { "loi-dang-nhap"?: string }> }) {
  const params = await searchParams;
  const context = accessContext(params);
  const participant = await currentParticipant();
  if (participant && !context) redirect("/tai-khoan");
  const error = params["loi-dang-nhap"];
  const message = error === "unavailable" ? "Đăng nhập Google chưa sẵn sàng. Vui lòng liên hệ Ban tổ chức."
    : error === "denied" ? "Tài khoản này chưa được cấp quyền truy cập TechFest."
    : error === "failed" ? "Phiên đăng nhập Google chưa hoàn tất. Hãy thử lại bằng tài khoản Gmail của bạn." : undefined;

  return <AccountAuthLayout description={context ? "Đăng nhập để tiếp tục đăng ký chương trình." : "Xem mã tham gia và kết quả đánh giá trong hồ sơ của bạn."}>
    <section aria-labelledby="profile-login-title">
      <span className="account-auth-icon"><UserRound size={22} aria-hidden="true" /></span>
      <h1 id="profile-login-title">{participant ? "Tiếp tục đăng ký" : "Đăng nhập TechFest"}</h1>
      {participant && context ? <form action={continueRegistration}>
        <AccessContextFields context={context} />
        <button className="button primary" type="submit">Tiếp tục đăng ký</button>
      </form> : <form className="google-sign-in" action="/auth/google" method="post">
        <AccessContextFields context={context} />
        {message && <p className="form-error" role="alert">{message}</p>}
        <button className="button secondary" type="submit">
          Đăng nhập với Google
        </button>
        <p className="google-sign-in-terms">Khi đăng nhập, bạn đồng ý với <Link href="/chinh-sach-bao-mat">chính sách bảo mật</Link> và{" "}
          <Link href="/dieu-khoan-va-dieu-kien">điều khoản sử dụng</Link>.</p>
      </form>}
    </section>
  </AccountAuthLayout>;
}
