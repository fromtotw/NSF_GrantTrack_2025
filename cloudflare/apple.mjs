import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";
import { randomBytes, createHash } from "node:crypto";
const issuer = "https://appleid.apple.com";
const jwks = createRemoteJWKSet(new URL(issuer + "/auth/keys"));
const nonce = (state) => createHash("sha256").update(state).digest("hex");
export async function apple(
  req,
  env,
  q,
  url,
  { origin, error, redirect, cookie, cookies, issue },
) {
  if (
    !env.APPLE_CLIENT_ID ||
    !env.APPLE_TEAM_ID ||
    !env.APPLE_KEY_ID ||
    !env.APPLE_PRIVATE_KEY
  )
    return error("Apple sign-in is not configured", 503);
  const redirect_uri = origin + "/api/auth/apple/callback";
  const client_id = env.APPLE_CLIENT_ID;
  if (req.method === "GET" && url.pathname === "/api/auth/apple") {
    if (url.origin !== origin) return redirect(origin + "/api/auth/apple");
    const state = randomBytes(32).toString("base64url");
    const params = new URLSearchParams({
      client_id,
      redirect_uri,
      state,
      nonce: nonce(state),
      scope: "name email",
      response_mode: "form_post",
      response_type: "code",
    });
    return redirect(issuer + "/auth/authorize?" + params, [
      cookie("apple", state, 600).replace("SameSite=Lax", "SameSite=None"),
    ]);
  }
  if (
    req.method !== "POST" ||
    url.href !== redirect_uri ||
    req.headers.get("origin") !== issuer
  )
    return error("Invalid Apple callback");
  const form = await req.formData();
  const state = cookies["__Host-apple"],
    code = form.get("code");
  if (!state || state !== form.get("state") || !code)
    return error("Invalid sign-in state");
  const key = await importPKCS8(
    env.APPLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    "ES256",
  );
  const client_secret = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: env.APPLE_KEY_ID })
    .setIssuer(env.APPLE_TEAM_ID)
    .setSubject(client_id)
    .setIssuedAt()
    .setAudience(issuer)
    .setExpirationTime("5m")
    .sign(key);
  const r = await fetch(issuer + "/auth/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id,
      client_secret,
      redirect_uri,
      code,
      grant_type: "authorization_code",
    }),
  });
  if (!r.ok) return error("Apple sign-in failed", 401);
  const { id_token } = await r.json();
  const verified = await jwtVerify(id_token, jwks, {
    issuer,
    audience: client_id,
    algorithms: ["RS256"],
  }).catch(() => null);
  const p = verified?.payload;
  if (
    !p?.sub ||
    p.nonce !== nonce(state) ||
    typeof p.email !== "string" ||
    ![true, "true"].includes(p.email_verified)
  )
    return error("Invalid Apple identity", 401);
  const email = p.email.toLowerCase();
  const existing = await q(
    "select id,apple_id,is_active from users where apple_id=$1 or lower(email)=$2",
    [p.sub, email],
  );
  const u = existing[0];
  if (
    existing.length > 1 ||
    (u && (!u.isActive || (u.appleId && u.appleId !== p.sub)))
  )
    return error("Account unavailable", 403);
  const [saved] = await q(
    u
      ? "update users set apple_id=$1 where id=$2 and (apple_id is null or apple_id=$1) and is_active returning id"
      : "insert into users(apple_id,email,trial_ends_at) values($1,$2,now()+interval '30 days') returning id",
    [p.sub, u?.id || email],
  );
  if (!saved) return error("Account unavailable", 403);
  return redirect("/", [cookie("apple", "", 0), await issue(q, saved.id)]);
}
