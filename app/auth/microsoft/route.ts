import { NextResponse, type NextRequest } from "next/server";
import { accessAuthPath, accessContextFromFields } from "@/lib/access-context";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminPath } from "@/lib/admin-path";
import { appUrl, isMailPreview } from "@/lib/mail";
import {
  microsoftAdminObjectId, microsoftAuthorizeUrl, microsoftConfig, microsoftFlowCookie,
  microsoftFlowDuration, microsoftParticipantDomains, microsoftSignInError, newMicrosoftFlow,
} from "@/lib/microsoft-auth";
import { administratorEmail } from "@/lib/store";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const sameOrigin = origin === appUrl().origin ||
    ((!origin || origin === "null") && request.headers.get("sec-fetch-site") === "same-origin");
  if (!sameOrigin) return new NextResponse(null, { status: 403 });
  const query = await request.formData();
  const area = query.get("area") === "admin" ? "admin" : "participant";
  if (area === "admin" && !isAdminNetworkAllowed(request.headers)) {
    return new NextResponse(null, { status: 403 });
  }
  const returnTo = area === "admin"
    ? adminPath + (query.get("chuyen-den") === "thu-thu" && isMailPreview() ? "?chuyen-den=thu-thu" : "")
    : accessAuthPath("/tai-khoan", accessContextFromFields(query));
  const config = microsoftConfig();
  if (!config || (area === "admin" ? !microsoftAdminObjectId() : !microsoftParticipantDomains().length)) {
    return NextResponse.redirect(microsoftSignInError(area, "unavailable", returnTo), 303);
  }

  const flow = newMicrosoftFlow(area, returnTo);
  const secure = config.redirectUri.startsWith("https:");
  const response = NextResponse.redirect(microsoftAuthorizeUrl(config, flow, area === "admin" ? administratorEmail : undefined), 303);
  response.cookies.set(microsoftFlowCookie(area, secure), JSON.stringify(flow), {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: microsoftFlowDuration,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
