import { profileReady, setupPath } from "@/lib/phone-verification";
import { errors as tokenErrors } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { accessContextFromFields, accessDestination } from "@/lib/access-context";
import { exchangeGoogleCode, googleConfig, googleFlowCookie } from "@/lib/google-auth";
import { appUrl, verificationMode } from "@/lib/mail";
import { readOAuthFlow, signInError, type SignInError } from "@/lib/oauth-flow";
import { endParticipantSession, googleParticipantLogin, legacyParticipantCookieName, participantCookieName, participantForSession, sessionDuration } from "@/lib/store";

export async function GET(request: NextRequest) {
  const origin = appUrl();
  const secure = origin.protocol === "https:";
  const cookie = { httpOnly: true, secure, sameSite: "lax" as const };
  const cookieName = googleFlowCookie(secure);
  const query = request.nextUrl.searchParams;
  const flow = readOAuthFlow(request.cookies.get(cookieName)?.value, query.get("state"));
  if (!flow) return NextResponse.redirect(signInError("/dang-nhap", "failed"));

  function finish(url: URL) {
    const response = NextResponse.redirect(url);
    response.cookies.set(cookieName, "", { ...cookie, path: "/", maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  const fail = (reason: SignInError) => finish(signInError("/dang-nhap", reason, flow.returnTo));
  const config = googleConfig();
  if (!config) return fail("unavailable");
  const code = query.get("code");
  if (!code || query.has("error")) return fail("failed");

  let identity;
  try {
    identity = await exchangeGoogleCode(config, flow, code);
  } catch (error) {
    console.warn("Google sign-in callback rejected", {
      code: error instanceof tokenErrors.JOSEError ? error.code : "verification_failed",
    });
    return fail("failed");
  }
  const token = googleParticipantLogin(identity, verificationMode());
  const participant = participantForSession(token, verificationMode());
  if (!token || !participant) return fail("denied");

  endParticipantSession(request.cookies.get(participantCookieName)?.value);
  const context = accessContextFromFields(new URL(flow.returnTo, origin).searchParams);
  const response = finish(new URL(!profileReady(participant.email) ? setupPath(context) : context ? accessDestination(context) : "/tai-khoan", origin));
  response.cookies.set(participantCookieName, token, { ...cookie, path: "/", maxAge: sessionDuration / 1000 });
  response.cookies.set(legacyParticipantCookieName, "", { ...cookie, path: "/tai-khoan", maxAge: 0 });
  return response;
}
