import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { appUrl } from "./mail";

export const oauthFlowDuration = 600;
export type SignInError = "unavailable" | "denied" | "failed";

export function newOAuthFlow(returnTo: string) {
  return { returnTo, state: randomBytes(32).toString("hex"), nonce: randomBytes(32).toString("hex"), verifier: randomBytes(32).toString("hex") };
}

export type OAuthFlow = ReturnType<typeof newOAuthFlow>;

const hex = /^[a-f0-9]{64}$/;

export function readOAuthFlow(cookie: string | undefined, state: string | null): OAuthFlow | undefined {
  if (!cookie || !state || !hex.test(state)) return;
  try {
    const flow = JSON.parse(cookie) as OAuthFlow;
    if (typeof flow.returnTo !== "string" ||
      ![flow.state, flow.nonce, flow.verifier].every(value => typeof value === "string" && hex.test(value))) return;
    return timingSafeEqual(Buffer.from(flow.state), Buffer.from(state)) ? flow : undefined;
  } catch {
    return;
  }
}

export function oauthChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function isSameOriginForm(headers: Headers) {
  const origin = headers.get("origin");
  return origin === appUrl().origin ||
    ((!origin || origin === "null") && headers.get("sec-fetch-site") === "same-origin");
}

export function signInError(path: string, reason: SignInError, returnTo?: string) {
  const url = new URL(returnTo?.split("?")[0] === path ? returnTo : path, appUrl());
  url.searchParams.set("loi-dang-nhap", reason);
  return url;
}
