import { createHash, generateKeyPairSync } from "node:crypto";
import { SignJWT } from "jose";

const providers = ["MICROSOFT_", "MICROSOFT_VHU_"].map(prefix => ({
  tenant: process.env[`${prefix}TENANT_ID`],
  clientId: process.env[`${prefix}CLIENT_ID`],
  clientSecret: process.env[`${prefix}CLIENT_SECRET`],
}));
const authorityFor = tenant => `https://login.microsoftonline.com/${tenant}`;
const fetchNetwork = globalThis.fetch;
let keys;

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const provider = providers.find(({ tenant }) => url.startsWith(`${authorityFor(tenant)}/`));
  if (!provider) return fetchNetwork(input, init);
  const authority = authorityFor(provider.tenant);
  keys ??= generateKeyPairSync("rsa", { modulusLength: 2048 });
  if (url === `${authority}/discovery/v2.0/keys`) {
    return Response.json({ keys: [{ ...keys.publicKey.export({ format: "jwk" }), kid: "e2e", alg: "RS256" }] });
  }
  if (url !== `${authority}/oauth2/v2.0/token`) return new Response(null, { status: 404 });

  const form = new URLSearchParams(init?.body);
  const code = JSON.parse(Buffer.from(form.get("code"), "base64url").toString("utf8"));
  const challenge = createHash("sha256").update(form.get("code_verifier")).digest("base64url");
  if (challenge !== code.challenge || form.get("client_id") !== provider.clientId || form.get("client_secret") !== provider.clientSecret ||
      form.get("grant_type") !== "authorization_code") return new Response(null, { status: 400 });

  const token = await new SignJWT({
    oid: code.objectId, tid: code.tokenTenant ?? provider.tenant,
    ...(!code.omitProfileClaims ? { acct: code.accountType ?? 0, preferred_username: code.email } : {}),
    nonce: code.invalidNonce ? "invalid" : code.nonce,
  }).setProtectedHeader({ alg: "RS256", kid: "e2e" }).setIssuer(`${authorityFor(code.tokenTenant ?? provider.tenant)}/v2.0`)
    .setAudience(provider.clientId).setSubject(code.objectId).setIssuedAt()
    .setExpirationTime("5m").sign(keys.privateKey);
  return Response.json({ id_token: token });
};
