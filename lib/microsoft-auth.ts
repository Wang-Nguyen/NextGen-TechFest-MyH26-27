import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { adminPath } from "./admin-path";
import { appUrl } from "./mail";
import { registrationEmailError } from "./registration";

const microsoftOrigin = "https://login.microsoftonline.com";
const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const microsoftCallbackPath = "/auth/microsoft/callback";
export const microsoftFlowDuration = 600;
export const vhuStudentDomain = "st.vhu.edu.vn";
type SignInArea = "admin" | "participant";

export function microsoftConfig(area: SignInArea) {
  const admin = area === "admin";
  const adminTenant = process.env.MICROSOFT_TENANT_ID?.trim().toLowerCase();
  const tenant = admin ? adminTenant : process.env.MICROSOFT_VHU_TENANT_ID?.trim().toLowerCase();
  const clientId = (admin ? process.env.MICROSOFT_CLIENT_ID : process.env.MICROSOFT_VHU_CLIENT_ID)?.trim().toLowerCase();
  const clientSecret = (admin ? process.env.MICROSOFT_CLIENT_SECRET : process.env.MICROSOFT_VHU_CLIENT_SECRET)?.trim();
  if (!tenant || !guid.test(tenant) || !clientId || !guid.test(clientId) || !clientSecret) return;
  if (!admin && tenant === adminTenant) return;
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

export function newMicrosoftFlow(area: SignInArea, returnTo: string) {
  return { area, returnTo, state: randomBytes(32).toString("hex"), nonce: randomBytes(32).toString("hex"), verifier: randomBytes(32).toString("hex") };
}

type MicrosoftFlow = ReturnType<typeof newMicrosoftFlow>;

export function readMicrosoftFlow(cookie?: string): MicrosoftFlow | undefined {
  if (!cookie) return;
  try {
    const flow = JSON.parse(cookie) as MicrosoftFlow;
    if ((flow.area !== "admin" && flow.area !== "participant") || typeof flow.returnTo !== "string") return;
    if (![flow.state, flow.nonce, flow.verifier].every(value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value))) return;
    return flow;
  } catch {
    return;
  }
}

export function microsoftFlowCookie(area: SignInArea, secure: boolean) {
  return `${secure ? "__Host-" : ""}techfest_microsoft_${area}`;
}

export function microsoftAuthorizeUrl(config: MicrosoftConfig, flow: MicrosoftFlow, loginHint?: string) {
  const url = new URL(`${config.authority}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code", response_mode: "query",
    scope: "openid profile", state: flow.state, nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256", prompt: "select_account",
    ...(loginHint ? { login_hint: loginHint } : {}),
  }).toString();
  return url;
}

export type MicrosoftIdentity = { tenant: string; objectId: string; email: string };

export async function verifyMicrosoftIdentity(
  token: string, config: MicrosoftConfig, flow: MicrosoftFlow, keys: JWTVerifyGetKey,
) {
  const { payload } = await jwtVerify(token, keys, {
    issuer: `${config.authority}/v2.0`, audience: config.clientId, algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub", "nonce", "tid", "oid",
      ...(flow.area === "participant" ? ["acct", "preferred_username"] : [])],
  });
  const isMember = payload.acct === 0 || payload.acct === "0";
  if (payload.tid !== config.tenant || payload.nonce !== flow.nonce ||
    (payload.acct !== undefined && !isMember) || typeof payload.oid !== "string" || !guid.test(payload.oid)) {
    throw new Error("Microsoft account is not eligible.");
  }
  const identity = { tenant: config.tenant, objectId: payload.oid.toLowerCase() };
  if (flow.area === "admin") return { area: flow.area, ...identity };

  const email = typeof payload.preferred_username === "string" ? payload.preferred_username.trim().toLowerCase() : "";
  if (registrationEmailError(email)) throw new Error("Microsoft participant email is invalid.");
  return { area: flow.area, ...identity, email };
}

const microsoftKeys = new Map<string, JWTVerifyGetKey>();

export async function exchangeMicrosoftCode(config: MicrosoftConfig, flow: MicrosoftFlow, code: string) {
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

export function microsoftSignInError(area: SignInArea, reason: "unavailable" | "denied" | "failed", returnTo?: string) {
  const base = area === "admin" ? adminPath : "/tai-khoan";
  const url = new URL(returnTo?.split("?")[0] === base ? returnTo : base, appUrl());
  url.searchParams.set("loi-dang-nhap", reason);
  return url;
}
