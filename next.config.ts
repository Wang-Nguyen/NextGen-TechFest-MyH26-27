import type { NextConfig } from "next";
import { adminPath } from "./lib/admin-path";

const config: NextConfig = {
  agentRules: false,
  serverExternalPackages: ["unpdf"],
  devIndicators: false,
  deploymentId: process.env.RAILWAY_DEPLOYMENT_ID,
  turbopack: { root: process.cwd() },
  experimental: { cpus: 2, authInterrupts: true, serverActions: { bodySizeLimit: "25mb" } },
  logging: { incomingRequests: false, serverFunctions: false },
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/admin/:path*", destination: `${adminPath}/:path*`, permanent: true },
      { source: "/quan-tri/:path*", destination: `${adminPath}/:path*`, permanent: false },
      { source: "/login", destination: "/dang-nhap", permanent: false },
      { source: "/danh-gia-nang-luc", destination: "/danh-gia", permanent: false },
      { source: "/test-so", destination: "/danh-gia#bai-danh-gia", permanent: false },
      { source: "/test-nghe", destination: "/danh-gia#bai-danh-gia", permanent: false },
      { source: "/danh-gia/:type(so|nghe)", destination: "/danh-gia#bai-danh-gia", permanent: false },
      { source: "/dang-ky-ngay-hoi/minh-hoa", destination: "/ngay-hoi#lich", permanent: false },
      { source: "/tai-khoan/minh-hoa", destination: "/tai-khoan", permanent: false },
      { source: "/faq", destination: "/huong-dan#faq", permanent: false },
      { source: "/tai-lieu", destination: "/huong-dan#tai-lieu", permanent: false },
      { source: "/quyen-rieng-tu", destination: "/chinh-sach-bao-mat", permanent: true },
    ];
  },
  async headers() {
    const https = process.env.APP_URL?.startsWith("https://") ||
      (!process.env.APP_URL && process.env.RAILWAY_DEPLOYMENT_ID && process.env.RAILWAY_PUBLIC_DOMAIN);
    return [{
      source: "/:path*",
      headers: [
        // Next.js client navigation keeps the original document's policy on the sign-in page.
        { key: "Content-Security-Policy", value: "base-uri 'self'; form-action 'self' https://login.microsoftonline.com https://accounts.google.com; frame-ancestors 'none'; object-src 'none'" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        ...(https ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
      ],
    }, ...[`${adminPath}/:path*`, "/tai-khoan/:path*", "/danh-gia/lam-bai/:path*", "/danh-gia/truc-tuyen/:path*", "/dang-nhap", "/auth/:path*", "/diem-danh-chuong-trinh/:path*", "/xac-nhan-email", "/quen-mat-khau", "/dat-lai-mat-khau"].map(source => ({
      source, headers: [{ key: "Cache-Control", value: "private, no-store" }],
    }))];
  },
};

export default config;
