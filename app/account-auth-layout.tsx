import type { ReactNode } from "react";
import "./account-auth.css";

export default function AccountAuthLayout({ description, registration = false, children }: {
  description: string;
  registration?: boolean;
  children: ReactNode;
}) {
  return <main className={registration ? "account-auth account-auth-registration" : "account-auth"}>
    <div className="account-auth-layout" data-page-intro>
      <div className="account-auth-art">
        <span>NEXTGEN TECHFEST 2027</span>
        <p>{description}</p>
      </div>
      <div className="account-auth-panel">{children}</div>
    </div>
  </main>;
}
