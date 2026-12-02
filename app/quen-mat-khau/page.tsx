import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { accessContext, type AccessQuery } from "@/lib/access-context";
import AccountAuthLayout from "../account-auth-layout";
import RecoveryForm from "./recovery-form";

export const metadata: Metadata = { title: "Quên mật khẩu", robots: { index: false, follow: false } };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<AccessQuery> }) {
  const context = accessContext(await searchParams);
  return <AccountAuthLayout description="Khôi phục quyền truy cập tài khoản TechFest của bạn.">
    <section aria-labelledby="recovery-title">
      <span className="account-auth-icon"><KeyRound size={22} aria-hidden="true" /></span>
      <h1 id="recovery-title">Quên mật khẩu</h1>
      <RecoveryForm context={context} />
    </section>
  </AccountAuthLayout>;
}
