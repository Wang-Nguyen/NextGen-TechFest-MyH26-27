import { createHash, generateKeyPairSync } from "node:crypto";
import { SignJWT } from "jose";

const tenant = process.env.MICROSOFT_TENANT_ID;
const authority = `https://login.microsoftonline.com/${tenant}`;
const fetchNetwork = globalThis.fetch;
let keys;
process.env.GEMINI_API_KEY = "test-gemini";
process.env.TWILIO_ACCOUNT_SID = "test";
process.env.TWILIO_AUTH_TOKEN = "test";
process.env.TWILIO_VERIFY_SERVICE_SID = "VA" + "0".repeat(32);

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://generativelanguage.googleapis.com/")) {
    const req = new Request(input, init);
    const body = await req.json();
    if (req.headers.get("x-goog-api-key") !== "test-gemini" || !body.contents[0].parts[0].text)
      return new Response(null, {status:403});
    const questions = Array.from({length:body.contents[0].parts[0].text === "overflow" ? 51 : 50}, (_,i) => ({
      prompt: "Câu nhận diện " + (i+1), options:["Một","Hai","Ba","Bốn"], answer:i ? "B" : "",
    }));
    return Response.json({ candidates:[{ finishReason:"STOP", content:{ parts:[{text:JSON.stringify({questions})}] } }] });
  }
  if (url.startsWith("https://verify.twilio.com/")) {
    const params = new URLSearchParams(await new Request(input, init).text());
    const to = params.get("To") || "+" + params.get("VerificationSid").slice(2);
    const sid = "VE" + to.slice(1);
    const status = params.has("Code") && params.get("Code") === "123456" ? "approved" : "pending";
    return Response.json({ to, sid, status });
  }
  const google = url === "https://oauth2.googleapis.com/token";
  if (!google && url !== "https://www.googleapis.com/oauth2/v3/certs" && !url.startsWith(`${authority}/`)) return fetchNetwork(input, init);
  keys ??= generateKeyPairSync("rsa", { modulusLength: 2048 });
  if (url === `${authority}/discovery/v2.0/keys` || url === "https://www.googleapis.com/oauth2/v3/certs") {
    return Response.json({ keys: [{ ...keys.publicKey.export({ format: "jwk" }), kid: "e2e", alg: "RS256" }] });
  }
  if (!google && url !== `${authority}/oauth2/v2.0/token`) return new Response(null, { status: 404 });

  const form = new URLSearchParams(init?.body);
  const code = JSON.parse(Buffer.from(form.get("code"), "base64url").toString("utf8"));
  const challenge = createHash("sha256").update(form.get("code_verifier")).digest("base64url");
  const prefix = google ? "GOOGLE" : "MICROSOFT";
  const clientId = process.env[`${prefix}_CLIENT_ID`];
  if (challenge !== code.challenge || form.get("client_id") !== clientId || form.get("client_secret") !== process.env[`${prefix}_CLIENT_SECRET`] ||
      form.get("grant_type") !== "authorization_code") return new Response(null, { status: 400 });

  const claims = google ? { email: code.email, email_verified: !code.unverified } : {
    oid: code.objectId, tid: tenant, ...(!code.omitProfileClaims ? { acct: code.accountType ?? 0 } : {}),
  };
  const token = await new SignJWT({
    ...claims,
    nonce: code.invalidNonce ? "invalid" : code.nonce,
  }).setProtectedHeader({ alg: "RS256", kid: "e2e" }).setIssuer(google ? "https://accounts.google.com" : `${authority}/v2.0`)
    .setAudience(clientId).setSubject(code.objectId).setIssuedAt()
    .setExpirationTime("5m").sign(keys.privateKey);
  return Response.json({ id_token: token });
};
