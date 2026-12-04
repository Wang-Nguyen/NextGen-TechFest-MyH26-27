import type { ReactNode } from "react";
import "./account-auth.css";

export default function AccountAuthLayout({ description, registration = false, children }: {
  description?: string;
  registration?: boolean;
  children: ReactNode;
}) {
  const variant = registration ? " account-auth-registration" : description ? "" : " account-auth-compact";
  return <main className={`account-auth${variant}`}>
    <div className="account-auth-layout" data-page-intro>
      {description && <div className="account-auth-art">
        <span>NEXTGEN TECHFEST 2027</span>
        <p>{description}</p>
      </div>}
      <div className="account-auth-panel">{children}</div>
    </div>
  </main>;
}
