import { NextResponse, type NextRequest } from "next/server";
import { accessAuthPath, accessContextFromFields } from "@/lib/access-context";
import { googleAuthorizeUrl, googleConfig, googleFlowCookie } from "@/lib/google-auth";
import { isSameOriginForm, newOAuthFlow, oauthFlowDuration, signInError } from "@/lib/oauth-flow";

export async function POST(request: NextRequest) {
  if (!isSameOriginForm(request.headers)) return new NextResponse(null, { status: 403 });
  const returnTo = accessAuthPath("/dang-nhap", accessContextFromFields(await request.formData()));
  const config = googleConfig();
  if (!config) return NextResponse.redirect(signInError("/dang-nhap", "unavailable", returnTo), 303);
  const flow = newOAuthFlow(returnTo);
  const secure = config.redirectUri.startsWith("https:");
  const response = NextResponse.redirect(googleAuthorizeUrl(config, flow), 303);
  response.cookies.set(googleFlowCookie(secure), JSON.stringify(flow), {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: oauthFlowDuration,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
