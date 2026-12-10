import { createHash, generateKeyPairSync } from "node:crypto";
import { SignJWT } from "jose";

const authority = `https://login.microsoftonline.com/${process.env.MICROSOFT_TENANT_ID}`;
const fetchNetwork = globalThis.fetch;
let keys;

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith(`${authority}/`)) return fetchNetwork(input, init);
  keys ??= generateKeyPairSync("rsa", { modulusLength: 2048 });
  if (url === `${authority}/discovery/v2.0/keys`) {
    return Response.json({ keys: [{ ...keys.publicKey.export({ format: "jwk" }), kid: "e2e", alg: "RS256" }] });
  }
  if (url !== `${authority}/oauth2/v2.0/token`) return new Response(null, { status: 404 });

  const form = new URLSearchParams(init?.body);
  const code = JSON.parse(Buffer.from(form.get("code"), "base64url").toString("utf8"));
  const challenge = createHash("sha256").update(form.get("code_verifier")).digest("base64url");
  if (challenge !== code.challenge || form.get("client_secret") !== process.env.MICROSOFT_CLIENT_SECRET ||
      form.get("grant_type") !== "authorization_code") return new Response(null, { status: 400 });

  const token = await new SignJWT({
    oid: code.objectId, tid: process.env.MICROSOFT_TENANT_ID,
    ...(!code.omitProfileClaims ? { acct: code.accountType ?? 0, preferred_username: code.email } : {}),
    nonce: code.invalidNonce ? "invalid" : code.nonce,
  }).setProtectedHeader({ alg: "RS256", kid: "e2e" }).setIssuer(`${authority}/v2.0`)
    .setAudience(process.env.MICROSOFT_CLIENT_ID).setSubject(code.objectId).setIssuedAt()
    .setExpirationTime("5m").sign(keys.privateKey);
  return Response.json({ id_token: token });
};
