import Link from "next/link";
import { accessAuthPath, type AccessContext } from "@/lib/access-context";

export const registrationAccessMessage = "Đăng nhập với Microsoft 365 để tiếp tục.";

export default function RegistrationAccess({ context }: { context: AccessContext }) {
  return <Link href={accessAuthPath("/tai-khoan", context)} className="festival-button filled">Đăng nhập</Link>;
}
