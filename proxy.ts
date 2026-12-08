import { NextResponse, type NextRequest } from "next/server";
import { isAdminNetworkAllowed } from "./lib/admin-network";

export function proxy(request: NextRequest) {
  if (isAdminNetworkAllowed(request.headers)) return NextResponse.next();

  return new NextResponse("Mạng của bạn chưa được phép truy cập cổng quản trị.", {
    status: 403,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

export const config = {
  matcher: "/quyen-quan-tri-admin/:path*",
};
