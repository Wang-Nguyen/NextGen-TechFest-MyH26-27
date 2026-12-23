import { ArrowRight, BadgeCheck } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { programAttendancePayload } from "@/lib/program-attendance-code";
import RegistrationQrDialog from "./registration-qr-dialog";
import "./program-registration-qr.css";

export default async function ProgramRegistrationQr({ code, title }: {
  code: string;
  title: string;
}) {
  const image = await QRCode.toDataURL(programAttendancePayload(code), { width: 256, margin: 4, errorCorrectionLevel: "M" });
  return <RegistrationQrDialog image={image} title={title} />;

}

export function RegistrationConfirmation() {
  return <section className="section container" id="ma-qr-dang-ky" aria-labelledby="registration-success-title">
    <div className="tile registration-qr-confirmation">
      <div className="registration-qr-heading">
        <BadgeCheck size={23} aria-hidden="true" />
        <h2 id="registration-success-title">Bạn đã đăng ký thành công</h2>
      </div>
      <Link href="/tai-khoan#suat-ngay-hoi" className="festival-button outlined">Xem chương trình trong hồ sơ <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
  </section>;
}
