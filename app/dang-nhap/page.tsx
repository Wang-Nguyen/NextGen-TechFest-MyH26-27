import { profileReady, setupPath } from "@/lib/phone-verification";
import { profileSession } from "@/lib/participant-profile";
import { CircleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accessContext, accessDestination, type AccessQuery } from "@/lib/access-context";
import { currentParticipant } from "@/lib/participant-access";
import { continueRegistration } from "../actions";
import AccountAuthLayout from "../account-auth-layout";
import AccessContextFields from "../access-context-fields";
import "./google-sign-in.css";

export const metadata = { title: "Đăng nhập TechFest" };

export default async function Login({ searchParams }: { searchParams: Promise<AccessQuery & { "loi-dang-nhap"?: string }> }) {
  const params = await searchParams;
  const context = accessContext(params);
  const session = await profileSession(true);
  if (session && !profileReady(session.email)) redirect(setupPath(context));
  const participant = await currentParticipant();
  if (participant && !context) redirect("/tai-khoan");
  if (participant && (context?.destination === "diem-danh" || context?.destination === "nop-bai")) redirect(accessDestination(context));
  const error = params["loi-dang-nhap"];
  const message = error === "unavailable" ? "Đăng nhập Google chưa sẵn sàng. Vui lòng liên hệ Ban tổ chức."
    : error === "denied" ? "Tài khoản này chưa được cấp quyền truy cập TechFest."
    : error === "failed" ? "Phiên đăng nhập Google chưa hoàn tất. Hãy thử lại bằng tài khoản Gmail của bạn." : undefined;

  return <AccountAuthLayout className="techfest-login" description="Hồ sơ tham gia TechFest">
    <section className="techfest-login-content" aria-labelledby="profile-login-title">
      <header className="techfest-login-heading">
        <h1 id="profile-login-title">{participant ? "Tiếp tục đăng ký" : "Đăng nhập TechFest"}</h1>
        <p>{context?.destination === "diem-danh" ? "Đăng nhập để tiếp tục điểm danh."
          : context?.destination === "nop-bai" ? "Đăng nhập để nộp bài."
          : context ? "Tiếp tục đăng ký chương trình bằng tài khoản của bạn." : "Hãy đăng nhập để xem nội dung của bạn"}</p>
      </header>
      {participant && context ? <form action={continueRegistration}>
        <AccessContextFields context={context} />
        <button className="button primary" type="submit">Tiếp tục đăng ký</button>
      </form> : <form className="google-sign-in" action="/auth/google" method="post">
        <AccessContextFields context={context} />
        {message && <p className="form-error" role="alert"><CircleAlert size={18} aria-hidden="true" />{message}</p>}
        <button className="google-sign-in-button" type="submit">
          <Image src="/techfest/google-g.png" width={20} height={20} alt="" unoptimized />
          Đăng nhập với Google
        </button>
        <p className="google-sign-in-terms">Khi đăng nhập, bạn đồng ý với <Link href="/chinh-sach-bao-mat">chính sách bảo mật</Link> và{" "}
          <Link href="/dieu-khoan-va-dieu-kien">điều khoản sử dụng</Link>.</p>
      </form>}
    </section>
  </AccountAuthLayout>;
}
