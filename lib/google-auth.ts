import { createRemoteJWKSet, jwtVerify } from "jose";
import { appUrl } from "./mail";
import { oauthChallenge, type OAuthFlow } from "./oauth-flow";
import { registrationEmailError } from "./registration";

export const googleOrigin = "https://accounts.google.com";
export const googleCallbackPath = "/auth/google/callback";
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId?.endsWith(".apps.googleusercontent.com") || !clientSecret) return;
  return { clientId, clientSecret, redirectUri: new URL(googleCallbackPath, appUrl()).href };
}

type GoogleConfig = NonNullable<ReturnType<typeof googleConfig>>;
export type GoogleIdentity = { subject: string; email: string };

export function googleFlowCookie(secure: boolean) {
  return `${secure ? "__Host-" : ""}techfest_google_signin`;
}

export function googleAuthorizeUrl(config: GoogleConfig, flow: OAuthFlow) {
  const url = new URL("/o/oauth2/v2/auth", googleOrigin);
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code",
    scope: "openid email", state: flow.state, nonce: flow.nonce, prompt: "select_account",
    code_challenge: oauthChallenge(flow.verifier), code_challenge_method: "S256",
  }).toString();
  return url;
}

export async function exchangeGoogleCode(config: GoogleConfig, flow: OAuthFlow, code: string): Promise<GoogleIdentity> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({
      client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri,
      grant_type: "authorization_code", code, code_verifier: flow.verifier,
    }),
  });
  if (!response.ok) throw new Error(`Google token exchange failed (${response.status}).`);
  const { id_token: token } = await response.json();
  if (typeof token !== "string") throw new Error("Google did not return an ID token.");
  const { payload } = await jwtVerify(token, googleKeys, {
    issuer: [googleOrigin, "accounts.google.com"], audience: config.clientId, algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub", "nonce", "email", "email_verified"],
  });
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (payload.nonce !== flow.nonce || payload.email_verified !== true ||
    !payload.sub || payload.sub.length > 255 || (payload.azp !== undefined && payload.azp !== config.clientId) ||
    registrationEmailError(email) || !email.endsWith("@gmail.com")) {
    throw new Error("Google account is not eligible.");
  }
  return { subject: payload.sub, email };
}
