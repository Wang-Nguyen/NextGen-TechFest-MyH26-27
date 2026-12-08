import { NextResponse, type NextRequest } from "next/server";
import { isAdminNetworkAllowed } from "./lib/admin-network";

const deniedMessage = "Địa chỉ IP của bạn không được cấp quyền truy cập trang quản trị.";
const signInPath = "/tai-khoan";
const deniedPage = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="refresh" content="5; url=${signInPath}">
    <title>Truy cập bị từ chối</title>
  </head>
  <body>
    <main>
      <h1>Truy cập bị từ chối</h1>
      <p>${deniedMessage}</p>
      <p>Bạn sẽ được chuyển đến trang đăng nhập chính sau 5 giây.</p>
      <a href="${signInPath}">Đến trang đăng nhập</a>
    </main>
  </body>
</html>`;

export function proxy(request: NextRequest) {
  if (isAdminNetworkAllowed(request.headers)) return NextResponse.next();

  const isPageRequest = request.method === "GET" && (
    request.headers.get("sec-fetch-mode") === "navigate" ||
    request.headers.get("accept")?.includes("text/html")
  );

  return new NextResponse(isPageRequest ? deniedPage : deniedMessage, {
    status: 403,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": isPageRequest ? "text/html; charset=utf-8" : "text/plain; charset=utf-8",
    },
  });
}

export const config = {
  matcher: "/quyen-quan-tri-admin/:path*",
};
