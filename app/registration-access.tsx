import Link from "next/link";
import { accessAuthPath, type AccessContext } from "@/lib/access-context";

export const registrationAccessMessage = "Bạn cần có tài khoản TechFest đã xác nhận email và đăng nhập để tiếp tục.";

export default function RegistrationAccess({ context }: { context: AccessContext }) {
  return <>
    <Link href={accessAuthPath("/tai-khoan", context)} className="festival-button filled">Đăng nhập</Link>
    <Link href={accessAuthPath("/dang-ky-ngay-hoi", context)} className="festival-button outlined">Tạo tài khoản</Link>
  </>;
}
