import test from "node:test";
import assert from "node:assert/strict";
import { session, origin, digest } from "./session.mjs";

test("Google authorization uses the Worker callback and rejects mismatched state", async () => {
  const url = new URL("/api/login", origin);
  const result = await session(
    new Request(url),
    { GOOGLE_CLIENT_ID: "test" },
    null,
    url,
  );
  const params = new URL(result.headers.get("location")).searchParams;
  assert.equal(
    params.get("redirect_uri"),
    origin + "/api/auth/google/callback",
  );
  assert.equal(params.get("code_challenge_method"), "S256");
  const callback = new URL(
    "/api/auth/google/callback?code=test&state=bad",
    origin,
  );
  const response = await session(
    new Request(callback, {
      headers: { cookie: result.headers.get("set-cookie").split(";")[0] },
    }),
    {},
    null,
    callback,
  );
  assert.equal(response.status, 400);
});

test("Email codes are browser-bound, session tokens are hashed, and mail uses a mocked transport", async (t) => {
  let code, proof, saved;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    code = JSON.parse(init.body).text.match(/\d{8}/)[0];
    return Response.json({});
  });
  const q = async (sql, args) => {
    if (sql.startsWith("insert into login_challenges")) {
      proof = args[2];
      return [{}];
    }
    if (sql.startsWith("update login_challenges")) {
      const valid = proof === args[1];
      if (valid) proof = null;
      return [{ valid }];
    }
    if (sql.startsWith("select id,is_active"))
      return [{ id: "test", isActive: true }];
    if (sql.startsWith("insert into user_sessions")) {
      saved = args[0];
      return [];
    }
    throw new Error(sql);
  };
  const url = new URL("/api/auth/email", origin);
  const request = (cookie = "", code) =>
    session(
      new Request(url, {
        method: "POST",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify({ email: "test@example.com", code }),
      }),
      { RESEND_API_KEY: "fake" },
      q,
      url,
    );
  const result = await request();
  const cookie = result.headers.get("set-cookie").split(";")[0];
  assert.equal((await request("", code)).status, 401);
  const verified = await request(cookie, code);
  assert.equal(verified.status, 200);
  const token = verified.headers.get("set-cookie").split(";")[0].split("=")[1];
  assert.equal(saved, digest(token));
  assert.equal((await request(cookie, code)).status, 401);
});

test("Cloudflare sends one login code using the configured sender and never falls back after errors", async (t) => {
  t.mock.method(globalThis, "fetch", () => assert.fail("unexpected fallback"));
  const sent = [];
  const env = {
    MAIL_FROM: "grants@alerts.sequencingmaster.com",
    EMAIL: {
      async send(message) {
        sent.push(message);
        return { messageId: "test" };
      },
    },
    RESEND_API_KEY: "unused",
  };
  const request = () => {
    const url = new URL("/api/auth/email", origin);
    return session(
      new Request(url, {
        method: "POST",
        headers: { origin, "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@example.com" }),
      }),
      env,
      async () => [{}],
      url,
    );
  };
  const r = await request();
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].from, env.MAIL_FROM);
  assert.equal(sent[0].to, "test@example.com");
  assert.match(sent[0].text, /\b\d{8}\b/);
  env.EMAIL.send = async () => {
    throw new Error("test");
  };
  t.mock.method(console, "error", () => {});
  assert.equal((await request()).status, 503);
});
