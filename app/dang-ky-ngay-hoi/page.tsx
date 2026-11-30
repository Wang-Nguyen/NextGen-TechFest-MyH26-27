import AccountAuthLayout from "../account-auth-layout";
import RegistrationForm from "../registration-form";
import { todayInVietnam } from "@/lib/registration";
import { accessContext, type AccessQuery } from "@/lib/access-context";

export const metadata = { title: "Đăng ký tài khoản" };
export const dynamic = "force-dynamic";

export default async function RegisterFestival({ searchParams }: { searchParams: Promise<AccessQuery> }) {
  const context = accessContext(await searchParams);
  return <AccountAuthLayout registration description={context ? "Tạo và xác nhận tài khoản TechFest để tiếp tục đăng ký." : "Tạo tài khoản để xem suất ngày hội và theo dõi kết quả đánh giá của bạn."}>
    <RegistrationForm today={todayInVietnam()} context={context} />
  </AccountAuthLayout>;
}
