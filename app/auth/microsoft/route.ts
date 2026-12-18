import { NextResponse, type NextRequest } from "next/server";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminPath } from "@/lib/admin-path";
import { appUrl, isMailPreview } from "@/lib/mail";
import {
  microsoftAdminObjectId, microsoftAuthorizeUrl, microsoftConfig, microsoftFlowCookie,
} from "@/lib/microsoft-auth";
import { isSameOriginForm, newOAuthFlow, oauthFlowDuration, signInError } from "@/lib/oauth-flow";
import { ownerAuthenticator, administratorEmail } from "@/lib/store";

export async function POST(request: NextRequest) {
  if (!isSameOriginForm(request.headers)) return new NextResponse(null, { status: 403 });
  const query = await request.formData();
  if (query.get("area") !== "admin") return NextResponse.redirect(new URL("/dang-nhap", appUrl()), 303);
  if (!isAdminNetworkAllowed(request.headers)) return new NextResponse(null, { status: 403 });

  if (ownerAuthenticator()) return new NextResponse(null, { status: 403 });
  const returnTo = adminPath + (query.get("chuyen-den") === "thu-thu" && isMailPreview() ? "?chuyen-den=thu-thu" : "");
  const config = microsoftConfig();
  if (!config || !microsoftAdminObjectId()) {
    return NextResponse.redirect(signInError(adminPath, "unavailable", returnTo), 303);
  }

  const flow = newOAuthFlow(returnTo);
  const secure = config.redirectUri.startsWith("https:");
  const response = NextResponse.redirect(microsoftAuthorizeUrl(config, flow, administratorEmail), 303);
  response.cookies.set(microsoftFlowCookie(secure), JSON.stringify(flow), {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: oauthFlowDuration,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
