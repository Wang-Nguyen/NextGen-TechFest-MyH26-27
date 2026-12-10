import { timingSafeEqual } from "node:crypto";
import { errors as tokenErrors } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { accessContextFromFields, accessDestination } from "@/lib/access-context";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { audit } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { appUrl, isMailPreview, verificationMode } from "@/lib/mail";
import {
  exchangeMicrosoftCode, microsoftAdminObjectId, microsoftConfig, microsoftFlowCookie,
  microsoftParticipantDomains, microsoftSignInError, readMicrosoftFlow,
} from "@/lib/microsoft-auth";
import {
  adminCookieName, administratorEmail, endParticipantSession, legacyParticipantCookieName,
  microsoftParticipantLogin, participantCookieName, sessionDuration, startAdminSession,
} from "@/lib/store";

export async function GET(request: NextRequest) {
  const origin = appUrl();
  const secure = origin.protocol === "https:";
  const state = request.nextUrl.searchParams.get("state");
  if (!state || !/^[a-f0-9]{64}$/.test(state)) return NextResponse.redirect(microsoftSignInError("participant", "failed"));
  const flow = (["admin", "participant"] as const)
    .map(area => readMicrosoftFlow(request.cookies.get(microsoftFlowCookie(area, secure))?.value))
    .find(candidate => candidate && timingSafeEqual(Buffer.from(candidate.state), Buffer.from(state)));
  if (!flow) return NextResponse.redirect(microsoftSignInError("participant", "failed"));
  const { area } = flow;
  const cookie = { httpOnly: true, secure, sameSite: "lax" as const };
  function finish(url: URL) {
    const response = NextResponse.redirect(url);
    response.cookies.set(microsoftFlowCookie(area, secure), "", { ...cookie, path: "/", maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  const fail = (reason: "unavailable" | "denied" | "failed") => finish(microsoftSignInError(flow.area, reason, flow.returnTo));
  if (flow.area === "admin" && !isAdminNetworkAllowed(request.headers)) return fail("denied");
  const config = microsoftConfig();
  if (!config) return fail("unavailable");
  const code = request.nextUrl.searchParams.get("code");
  if (!code || request.nextUrl.searchParams.has("error")) return fail("failed");
  let identity;
  try {
    identity = await exchangeMicrosoftCode(config, flow, code);
  } catch (error) {
    console.warn("Microsoft sign-in callback rejected", {
      area,
      code: error instanceof tokenErrors.JOSEError ? error.code : "verification_failed",
      claim: error instanceof tokenErrors.JWTClaimValidationFailed ? error.claim : undefined,
    });
    return fail("failed");
  }

  const returnUrl = new URL(flow.returnTo, origin);
  const maxAge = sessionDuration / 1000;
  if (identity.area === "admin") {
    if (identity.objectId !== microsoftAdminObjectId()) return fail("denied");
    const token = startAdminSession("administrator");
    audit({ id: "administrator", name: administratorEmail, role: "administrator", scope: null }, "auth.login", "administrator");
    const preview = returnUrl.searchParams.get("chuyen-den") === "thu-thu" && isMailPreview();
    const response = finish(new URL(preview ? `${adminPath}/thu-thu` : adminPath, origin));
    response.cookies.set(adminCookieName, token, { ...cookie, path: adminPath, maxAge });
    return response;
  }

  if (!microsoftParticipantDomains().includes(identity.email.split("@")[1])) return fail("denied");
  const token = microsoftParticipantLogin(identity, verificationMode());
  if (!token) return fail("denied");
  endParticipantSession(request.cookies.get(participantCookieName)?.value);
  endParticipantSession(request.cookies.get(legacyParticipantCookieName)?.value);
  const context = accessContextFromFields(returnUrl.searchParams);
  const response = finish(new URL(context ? accessDestination(context) : "/tai-khoan", origin));
  response.cookies.set(participantCookieName, token, { ...cookie, path: "/", maxAge });
  response.cookies.set(legacyParticipantCookieName, "", { ...cookie, path: "/tai-khoan", maxAge: 0 });
  return response;
}
