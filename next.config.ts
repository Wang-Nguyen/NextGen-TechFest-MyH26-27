import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  deploymentId: process.env.RAILWAY_DEPLOYMENT_ID,
  turbopack: { root: process.cwd() },
  logging: { incomingRequests: false, serverFunctions: false },
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/quan-tri/:path*", destination: "/admin/:path*", permanent: false },
      { source: "/dang-nhap", destination: "/tai-khoan", permanent: false },
      { source: "/danh-gia-nang-luc", destination: "/danh-gia", permanent: false },
      { source: "/test-so", destination: "/danh-gia#bai-danh-gia", permanent: false },
      { source: "/test-nghe", destination: "/danh-gia#bai-danh-gia", permanent: false },
      { source: "/danh-gia/:type(so|nghe)", destination: "/danh-gia#bai-danh-gia", permanent: false },
      { source: "/dang-ky-ngay-hoi/minh-hoa", destination: "/ngay-hoi#lich", permanent: false },
      { source: "/tai-khoan/minh-hoa", destination: "/tai-khoan", permanent: false },
      { source: "/faq", destination: "/huong-dan#faq", permanent: false },
      { source: "/tai-lieu", destination: "/huong-dan#tai-lieu", permanent: false },
    ];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    }];
  },
};

export default config;
