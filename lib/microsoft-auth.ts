import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { appUrl } from "./mail";
import { oauthChallenge, type OAuthFlow } from "./oauth-flow";

const microsoftOrigin = "https://login.microsoftonline.com";
const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const microsoftCallbackPath = "/auth/microsoft/callback";
export function microsoftConfig() {
  const tenant = process.env.MICROSOFT_TENANT_ID?.trim().toLowerCase();
  const clientId = process.env.MICROSOFT_CLIENT_ID?.trim().toLowerCase();
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
  if (!tenant || !guid.test(tenant) || !clientId || !guid.test(clientId) || !clientSecret) return;
  return {
    tenant, clientId, clientSecret,
    authority: `${microsoftOrigin}/${tenant}`,
    redirectUri: new URL(microsoftCallbackPath, appUrl()).href,
  };
}

type MicrosoftConfig = NonNullable<ReturnType<typeof microsoftConfig>>;

export function microsoftAdminObjectId() {
  const id = process.env.MICROSOFT_ADMIN_OBJECT_ID?.trim().toLowerCase();
  return id && guid.test(id) ? id : undefined;
}

export function microsoftFlowCookie(secure: boolean) {
  return `${secure ? "__Host-" : ""}techfest_microsoft_admin`;
}

export function microsoftAuthorizeUrl(config: MicrosoftConfig, flow: OAuthFlow, loginHint?: string) {
  const url = new URL(`${config.authority}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code", response_mode: "query",
    scope: "openid profile", state: flow.state, nonce: flow.nonce,
    code_challenge: oauthChallenge(flow.verifier),
    code_challenge_method: "S256", prompt: "select_account",
    ...(loginHint ? { login_hint: loginHint } : {}),
  }).toString();
  return url;
}

export async function verifyMicrosoftIdentity(
  token: string, config: MicrosoftConfig, flow: OAuthFlow, keys: JWTVerifyGetKey,
) {
  const { payload } = await jwtVerify(token, keys, {
    issuer: `${config.authority}/v2.0`, audience: config.clientId, algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub", "nonce", "tid", "oid"],
  });
  const isMember = payload.acct === 0 || payload.acct === "0";
  if (payload.tid !== config.tenant || payload.nonce !== flow.nonce ||
    (payload.acct !== undefined && !isMember) || typeof payload.oid !== "string" || !guid.test(payload.oid)) {
    throw new Error("Microsoft account is not eligible.");
  }
  return { objectId: payload.oid.toLowerCase() };
}

const microsoftKeys = new Map<string, JWTVerifyGetKey>();

export async function exchangeMicrosoftCode(config: MicrosoftConfig, flow: OAuthFlow, code: string) {
  const response = await fetch(`${config.authority}/oauth2/v2.0/token`, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({
      client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri,
      grant_type: "authorization_code", code, code_verifier: flow.verifier,
    }),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    const codes = Array.isArray(failure?.error_codes) ? failure.error_codes.filter(Number.isInteger) : [];
    console.warn("Microsoft token exchange rejected", { status: response.status, codes });
    throw new Error("Microsoft sign-in failed.");
  }
  const { id_token: token } = await response.json();
  if (typeof token !== "string") throw new Error("Microsoft did not return an ID token.");
  let keys = microsoftKeys.get(config.tenant);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${config.authority}/discovery/v2.0/keys`));
    microsoftKeys.set(config.tenant, keys);
  }
  return verifyMicrosoftIdentity(token, config, flow, keys);
}
