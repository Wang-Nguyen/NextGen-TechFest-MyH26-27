import { adminPath } from "@/lib/admin-path";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { School } from "lucide-react";
import { activeSchoolAccount, adminViewer } from "@/lib/admin-operations";
import { adminCookieName } from "@/lib/store";
import SignIn from "../../sign-in";

export const metadata = { title: "Đăng nhập đầu mối trường" };

export default async function SchoolSignInPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!activeSchoolAccount(id)) notFound();
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (viewer?.role === "school" && viewer.id === id) redirect(`${adminPath}?m=schools`);

  return <main className="admin-login">
    <section className="surface auth-form" data-page-intro>
      <span className="icon-box"><School aria-hidden="true" /></span>
      <h1>Đăng nhập đầu mối trường</h1>
      <p className="supporting">Dùng tên đăng nhập và mật khẩu được Ban tổ chức cấp.</p>
      <SignIn schoolAccount={id} />
    </section>
  </main>;
}
