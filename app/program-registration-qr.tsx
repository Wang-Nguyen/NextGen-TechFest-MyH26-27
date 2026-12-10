import { ArrowRight, BadgeCheck, QrCode } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { adminPath } from "@/lib/admin-path";
import { appUrl } from "@/lib/mail";
import "./program-registration-qr.css";

export default async function ProgramRegistrationQr({ code, title, confirmation = false }: {
  code: string;
  title: string;
  confirmation?: boolean;
}) {
  const url = new URL(`${adminPath}/xac-minh-dang-ky/${code}`, appUrl());
  const image = await QRCode.toDataURL(url.href, { width: 208, margin: 4, errorCorrectionLevel: "M" });
  const qr = <div className="registration-qr-content">
    <Image src={image} alt={`Mã QR đăng ký ${title}`} width={208} height={208} unoptimized />
    <div>
      <strong>{title}</strong>
      <p>Xuất trình mã này để Ban tổ chức xác minh đăng ký của bạn.</p>
    </div>
  </div>;

  if (!confirmation) return <details className="registration-qr-toggle">
    <summary aria-label={`QR đăng ký ${title}`}>
      <QrCode size={16} aria-hidden="true" />
      <span className="registration-qr-show">Hiện QR</span>
      <span className="registration-qr-hide">Ẩn QR</span>
    </summary>
    {qr}
  </details>;

  return <section className="section container" id="ma-qr-dang-ky" aria-labelledby="registration-success-title">
    <div className="tile registration-qr-confirmation">
      <div className="registration-qr-heading">
        <BadgeCheck size={23} aria-hidden="true" />
        <h2 id="registration-success-title">Bạn đã đăng ký thành công</h2>
      </div>
      {qr}
      <Link href="/tai-khoan#suat-ngay-hoi" className="festival-button outlined">Xem suất trong hồ sơ <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
  </section>;
}
