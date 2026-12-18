import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function AdminBackLink({ href, destination }: { href: string; destination: string }) {
  const label = `Trở lại ${destination}`;
  return <Link href={href} className="ops-program-back festival-button outlined admin-button-compact"
    title={label} aria-label={label}>
    <ArrowLeft size={17} aria-hidden="true" /> Trở lại
  </Link>;
}
