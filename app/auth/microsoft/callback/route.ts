import { errors as tokenErrors } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { audit } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { appUrl, isMailPreview } from "@/lib/mail";
import {
  exchangeMicrosoftCode, microsoftAdminObjectId, microsoftConfig, microsoftFlowCookie,
} from "@/lib/microsoft-auth";
import { readOAuthFlow, signInError, type SignInError } from "@/lib/oauth-flow";
import { ownerAuthenticator, adminCookieName, administratorEmail, sessionDuration, startAdminSession } from "@/lib/store";

export async function GET(request: NextRequest) {
  const origin = appUrl();
  const secure = origin.protocol === "https:";
  const cookieName = microsoftFlowCookie(secure);
  const query = request.nextUrl.searchParams;
  const flow = readOAuthFlow(request.cookies.get(cookieName)?.value, query.get("state"));
  if (!flow) return NextResponse.redirect(signInError(adminPath, "failed"));
  const cookie = { httpOnly: true, secure, sameSite: "lax" as const };
  function finish(url: URL) {
    const response = NextResponse.redirect(url);
    response.cookies.set(cookieName, "", { ...cookie, path: "/", maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  const fail = (reason: SignInError) => finish(signInError(adminPath, reason, flow.returnTo));
  if (!isAdminNetworkAllowed(request.headers)) return fail("denied");
  const config = microsoftConfig();
  if (!config) return fail("unavailable");
  const code = query.get("code");
  if (!code || query.has("error")) return fail("failed");
  let identity;
  try {
    identity = await exchangeMicrosoftCode(config, flow, code);
  } catch (error) {
    console.warn("Microsoft sign-in callback rejected", {
      code: error instanceof tokenErrors.JOSEError ? error.code : "verification_failed",
      claim: error instanceof tokenErrors.JWTClaimValidationFailed ? error.claim : undefined,
    });
    return fail("failed");
  }

  if (ownerAuthenticator() || identity.objectId !== microsoftAdminObjectId()) return fail("denied");
  const returnUrl = new URL(flow.returnTo, origin);
  const token = startAdminSession("administrator");
  audit({ id: "administrator", name: administratorEmail, role: "administrator", scope: null }, "auth.login", "administrator");
  const preview = returnUrl.searchParams.get("chuyen-den") === "thu-thu" && isMailPreview();
  const response = finish(new URL(preview ? `${adminPath}/thu-thu` : adminPath, origin));
  response.cookies.set(adminCookieName, token, { ...cookie, path: adminPath, maxAge: sessionDuration / 1000 });
  return response;
}
