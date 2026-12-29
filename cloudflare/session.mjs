import { apple } from "./apple.mjs";
import { send } from "./alerts.mjs";
import { z } from "zod";
import { randomBytes, randomInt, createHash } from "node:crypto";
export const origin = "https://grant.sequencingmaster.com";
const callback = origin + "/api/auth/google/callback";
const random = () => randomBytes(32).toString("base64url");
export const digest = (s) => createHash("sha256").update(s).digest("base64url");
export const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const error = (message, status = 400) =>
  json({ message, error: message }, status);
const cookie = (name, value, ttl) =>
  "__Host-" +
  name +
  "=" +
  value +
  "; Path=/; Max-Age=" +
  ttl +
  "; Secure; HttpOnly; SameSite=Lax";
function redirect(location, cookies = []) {
  const headers = new Headers({
    Location: location,
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}
async function issue(q, userId) {
  const id = random();
  await q(
    "insert into user_sessions(id,user_id,expires_at) values($1,$2,now()+interval '7 days')",
    [digest(id), userId],
  );
  return cookie("session", id, 604800);
}
export async function session(req, env, q, url) {
  const path = url.pathname;
  const cookies = Object.fromEntries(
    (req.headers.get("cookie") || "").split(/;\s*/).map((x) => x.split("=")),
  );
  if (path === "/api/auth/email" && req.method === "POST") {
    if (
      url.origin !== origin ||
      req.headers.get("origin") !== origin ||
      !req.headers.get("content-type")?.includes("application/json")
    )
      return error("Invalid origin", 403);
    const { email, code } = z
      .object({
        email: z.string().trim().email().max(255).toLowerCase(),
        code: z
          .string()
          .regex(/^\d{8}$/)
          .optional(),
      })
      .parse(await req.json());
    const ip = digest(req.headers.get("cf-connecting-ip") || "local");
    if (!code) {
      const nonce = random(),
        pin = String(randomInt(10000000, 100000000));
      const allowed = await q(
        `insert into login_challenges(email,ip_hash,proof)
 select $1,$2,$3 where (select count(*) from login_challenges where ip_hash=$2 and created_at>now()-interval '10 minutes')<5
 on conflict(email) do update set ip_hash=excluded.ip_hash,proof=excluded.proof,attempts=0,created_at=now()
 where login_challenges.created_at<now()-interval '90 seconds' returning email`,
        [email, ip, digest(nonce + pin)],
      );
      if (!allowed.length)
        return error("Please wait before requesting another code.", 429);
      if (
        !(await send(
          env,
          email,
          "Your NSF Grants Tracker sign-in code",
          "Your code is " +
            pin +
            ". Enter it in the same browser within 10 minutes. If you did not request it, ignore this email.",
        ))
      )
        return error("Email delivery is unavailable for this address.", 503);
      const result = json({ sent: true });
      result.headers.set("Set-Cookie", cookie("challenge", nonce, 600));
      return result;
    }
    const proof = digest((cookies["__Host-challenge"] || "") + code);
    const [challenge] = await q(
      `update login_challenges set attempts=case when proof=$2 then 5 else attempts+1 end
 where email=$1 and attempts<5 and created_at>now()-interval '10 minutes' returning proof=$2 as valid`,
      [email, proof],
    );
    if (!challenge?.valid) return error("Incorrect or expired code.", 401);
    const users = await q(
      "select id,is_active from users where lower(email)=$1",
      [email],
    );
    if (users.length > 1 || (users.length && !users[0].isActive))
      return error("Account unavailable", 403);
    const user =
      users[0] ||
      (
        await q(
          "insert into users(email,trial_ends_at) values($1,now()+interval '30 days') returning id",
          [email],
        )
      )[0];
    const result = json({ success: true });
    result.headers.set("Set-Cookie", await issue(q, user.id));
    return result;
  }
  const token = cookies["__Host-session"];
  if (
    (path === "/api/login" || path === "/api/auth/google") &&
    req.method === "GET"
  ) {
    if (url.origin !== origin) return redirect(origin + "/api/login");
    const verifier = random();
    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: callback,
      response_type: "code",
      scope: "openid email profile",
      state: digest("state" + verifier),
      code_challenge: digest(verifier),
      code_challenge_method: "S256",
    });
    return redirect("https://accounts.google.com/o/oauth2/v2/auth?" + params, [
      cookie("oauth", verifier, 600),
    ]);
  }
  if (
    ["/api/callback", "/api/auth/google/callback"].includes(path) &&
    req.method === "GET"
  ) {
    const verifier = cookies["__Host-oauth"],
      code = url.searchParams.get("code");
    if (
      url.origin !== origin ||
      !verifier ||
      !code ||
      url.searchParams.get("state") !== digest("state" + verifier)
    )
      return error("Invalid or expired sign-in request");
    const exchange = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        code,
        code_verifier: verifier,
        redirect_uri: callback,
        grant_type: "authorization_code",
      }),
    });
    if (!exchange.ok) return error("Google sign-in failed", 401);
    const profile = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: {
          Authorization: "Bearer " + (await exchange.json()).access_token,
        },
      },
    );
    if (!profile.ok) return error("Google profile unavailable", 401);
    const p = await profile.json();
    if (!p.sub || !p.email || p.email_verified !== true)
      return error("Verified email required", 403);
    const email = p.email.toLowerCase();
    const existing = await q(
      "select id,google_id,is_active from users where google_id=$1 or lower(email)=$2",
      [p.sub, email],
    );
    const u = existing[0];
    if (
      existing.length > 1 ||
      (u && (!u.isActive || (u.googleId && u.googleId !== p.sub)))
    )
      return error("Account unavailable", 403);
    // Google is authoritative for Gmail and managed Google Workspace addresses.
    if (u && !u.googleId && !email.endsWith("@gmail.com") && !p.hd)
      return error("Account linking requires a managed or Gmail address", 403);
    const [saved] = await q(
      u
        ? "update users set google_id=$1,first_name=$2,last_name=$3,profile_image_url=$4,updated_at=now() where id=$5 and (google_id is null or google_id=$1) and is_active returning id"
        : "insert into users(google_id,first_name,last_name,profile_image_url,email,trial_ends_at,subscription_status) values($1,$2,$3,$4,$5,now()+interval '30 days','trial') returning id",
      [p.sub, p.given_name, p.family_name, p.picture, u?.id || email],
    );
    if (!saved) return error("Account unavailable", 403);
    return redirect("/", [cookie("oauth", "", 0), await issue(q, saved.id)]);
  }
  if (
    (path === "/api/logout" && req.method === "GET") ||
    (path === "/api/auth/logout" && req.method === "POST")
  ) {
    if (token)
      await q("delete from user_sessions where id=$1", [digest(token)]);
    const clear = cookie("session", "", 0);
    if (req.method === "GET") return redirect("/", [clear]);
    const r = json({ message: "Logged out successfully" });
    r.headers.set("Set-Cookie", clear);
    return r;
  }
  if (path.startsWith("/api/auth/apple"))
    return apple(req, env, q, url, {
      origin,
      error,
      redirect,
      cookie,
      cookies,
      issue,
    });
  if (!token) return error("Authentication required", 401);
  const [user] = await q(
    "select u.* from users u join user_sessions s on s.user_id=u.id where s.id=$1 and s.expires_at>now() and u.is_active",
    [digest(token)],
  );
  return user || error("Authentication required", 401);
}
