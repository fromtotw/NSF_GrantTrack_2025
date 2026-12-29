import { Client } from "pg";
import { z } from "zod";
import {
  agentConfigSchema,
  userKeywordsUpdateSchema,
  createNotificationSubscriptionSchema,
  updateNotificationSubscriptionSchema,
} from "../shared/schema";
import { session, json, error } from "./session.mjs";
import { payments } from "./payments.mjs";
import { send, analyze, scheduledAlerts } from "./alerts.mjs";
import { refreshNeonGrants, backfill } from "./refresh.mjs";

export async function database(env, fn) {
  const db = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await db.connect();
  const q = async (sql, args = []) =>
    (await db.query(sql, args)).rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [
          k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()),
          v,
        ]),
      ),
    );
  try {
    return await fn(q);
  } finally {
    await db.end();
  }
}
function status(u) {
  const trialDaysRemaining =
    u.subscriptionStatus === "trial" && u.trialEndsAt
      ? Math.max(0, Math.ceil((u.trialEndsAt - Date.now()) / 86400000))
      : 0;
  return {
    ...u,
    trialDaysRemaining,
    isSubscriptionActive:
      trialDaysRemaining > 0 ||
      (u.subscriptionStatus === "active" &&
        (!u.subscriptionEndsAt || u.subscriptionEndsAt > Date.now())),
  };
}
async function details(q, user) {
  const id = [user.id];
  return {
    ...status(user),
    keywords: await q("select * from user_keywords where user_id=$1", id),
    notificationSubscriptions: await q(
      "select * from notification_subscriptions where user_id=$1",
      id,
    ),
    agent:
      (await q("select * from user_agents where user_id=$1", id))[0] || null,
  };
}
async function admin(q, user, path, method, body, env) {
  if (!user.isAdmin) return error("Admin access required", 403);
  if (method === "GET" && ["/users", "/stats"].includes(path)) {
    const users = (
      await q(
        "select u.*,(select count(*)::int from notification_subscriptions where user_id=u.id) subscription_count from users u order by created_at desc",
      )
    ).map(status);
    if (path === "/users") return json({ users, total: users.length });
    const count = (f) => users.filter(f).length;
    return json({
      totalUsers: users.length,
      activeUsers: count((x) => x.isActive),
      trialUsers: count((x) => x.subscriptionStatus === "trial"),
      subscribedUsers: count((x) => x.subscriptionStatus === "active"),
      adminUsers: count((x) => x.isAdmin),
      recentUsers: count((x) => x.createdAt > Date.now() - 604800000),
      totalSubscriptions: users.reduce((s, x) => s + x.subscriptionCount, 0),
    });
  }
  const match = path.match(
    /^\/users\/([^/]+)(?:\/(make-admin|extend-subscription))?$/,
  );
  if (!match) return error("Not found", 404);
  const [, id, action] = match;
  const [target] = await q("select * from users where id=$1", [id]);
  if (!target) return error("User not found", 404);
  if (method === "GET" && !action) return json(await details(q, target));
  if (method !== "POST" || !action) return error("Method not allowed", 405);
  if (action === "make-admin") {
    await q("update users set is_admin=true,updated_at=now() where id=$1", [
      id,
    ]);
    return json({ success: true, message: "Administrator access granted" });
  }
  if (![1, 3].includes(body.months)) return error("Choose one or three months");
  const [updated] = await q(
    "update users set subscription_status='active',subscription_ends_at=greatest(now(),subscription_ends_at)+make_interval(months=>$2),updated_at=now() where id=$1 returning subscription_ends_at",
    [id, body.months],
  );
  const mailed = await send(
    env,
    target.email,
    "NSF Grants Tracker subscription extended",
    "Your subscription now runs through " +
      updated.subscriptionEndsAt.toISOString().slice(0, 10),
  ).catch(() => false);
  return json({
    success: true,
    newEndDate: updated.subscriptionEndsAt,
    emailSent: mailed,
    message: "Subscription extended",
  });
}
async function subscriptions(q, user, id, method, body) {
  const args = [user.id];
  if (!id && method === "GET")
    return json({
      subscriptions: await q(
        "select * from notification_subscriptions where user_id=$1 order by created_at desc",
        args,
      ),
    });
  let subscription;
  if (!id && method === "POST") {
    const b = createNotificationSubscriptionSchema.parse(body);
    [subscription] = await q(
      "insert into notification_subscriptions(user_id,name,keywords,email,min_relevance_score,notification_frequency,is_active) values($1,$2,$3,$4,$5,$6,$7) returning *",
      [
        user.id,
        b.name,
        JSON.stringify(b.keywords),
        b.email,
        b.minRelevanceScore,
        b.notificationFrequency,
        b.isActive,
      ],
    );
    return json({ subscription }, 201);
  }
  if (!id || Number(id) > 2147483647) return error("Invalid subscription ID");
  args.push(id);
  if (method === "GET")
    [subscription] = await q(
      "select * from notification_subscriptions where user_id=$1 and id=$2",
      args,
    );
  else if (method === "DELETE")
    [subscription] = await q(
      "delete from notification_subscriptions where user_id=$1 and id=$2 returning id",
      args,
    );
  else if (method === "PUT") {
    const b = updateNotificationSubscriptionSchema.parse(body);
    [subscription] = await q(
      "update notification_subscriptions set name=coalesce($3,name),keywords=coalesce($4,keywords),email=coalesce($5,email),min_relevance_score=coalesce($6,min_relevance_score),notification_frequency=coalesce($7,notification_frequency),is_active=coalesce($8,is_active),updated_at=now() where user_id=$1 and id=$2 returning *",
      [
        ...args,
        b.name,
        JSON.stringify(b.keywords),
        b.email,
        b.minRelevanceScore,
        b.notificationFrequency,
        b.isActive,
      ],
    );
  } else return error("Method not allowed", 405);
  return subscription
    ? json({ subscription })
    : error("Subscription not found", 404);
}
export async function api(req, env, url) {
  const path = url.pathname,
    method = req.method,
    route = method + " " + path;
  if (
    method !== "GET" &&
    req.headers.has("origin") &&
    req.headers.get("origin") !== url.origin &&
    !(
      path === "/api/auth/apple/callback" &&
      req.headers.get("origin") === "https://appleid.apple.com"
    )
  )
    return error("Invalid origin", 403);
  try {
    return await database(env, async (q) => {
      if (
        ["GET /api/payments/plans", "POST /api/payments/webhook"].includes(
          route,
        )
      )
        return payments(q, env, route, req);
      const auth = await session(req, env, q, url);
      if (auth instanceof Response) return auth;
      const user = status(auth),
        id = [user.id];
      if (route === "GET /api/auth/user") return json(user);
      if (route === "GET /api/auth/me") {
        const { keywords, agent } = await details(q, user);
        return json({ user, keywords, agent });
      }
      if (path.startsWith("/api/payments/"))
        return payments(q, env, route, req, user);
      let body = {};
      if (["PUT", "POST"].includes(method) && req.body) {
        const raw = await req.text();
        if (raw.length > 65536) return error("Payload too large", 413);
        if (raw) body = z.record(z.unknown()).parse(JSON.parse(raw));
      }
      if (path.startsWith("/api/nmin_123/"))
        return admin(
          q,
          user,
          path.slice("/api/nmin_123".length),
          method,
          body,
          env,
        );
      const sub = path.match(
        /^\/api\/notification-subscriptions(?:\/(\d+))?\/?$/,
      );
      if (sub) return subscriptions(q, user, sub[1], method, body);
      if (route === "PUT /api/auth/update-email-notifications") {
        const enabled = z.boolean().parse(body.emailNotifications);
        await q(
          "update users set email_notifications=$2,updated_at=now() where id=$1",
          [user.id, enabled],
        );
        return json({ success: true, emailNotifications: enabled });
      }
      if (route === "PUT /api/auth/keywords") {
        const { keywords } = userKeywordsUpdateSchema.parse(body);
        await q("begin");
        await q("delete from user_keywords where user_id=$1", id);
        await q(
          'insert into user_keywords(user_id,keyword,min_relevance_score) select $1,keyword,"minRelevanceScore" from json_to_recordset($2::json) as x(keyword text,"minRelevanceScore" int)',
          [user.id, JSON.stringify(keywords)],
        );
        await q("commit");
        return json({ keywords });
      }
      if (route === "POST /api/agent/config") {
        const b = agentConfigSchema.parse(body);
        await q(
          "insert into user_agents(user_id,name,is_active,config) values($1,$2,$3,$4) on conflict(user_id) do update set name=excluded.name,is_active=excluded.is_active,config=excluded.config",
          [user.id, b.name, b.isActive, JSON.stringify(b)],
        );
        return json(b);
      }
      if (["GET /api/agent/config", "POST /api/agent/test"].includes(route)) {
        const [agent] = await q(
          "select * from user_agents where user_id=$1",
          id,
        );
        const config = agent?.config || {
          name: agent?.name || "",
          email: user.email,
          keywords: (
            await q("select keyword from user_keywords where user_id=$1", id)
          ).map((x) => x.keyword),
          isActive: agent?.isActive ?? true,
          minRelevanceScore: 70,
        };
        if (method === "GET") return json(config);
        if (!config.keywords.length) return error("Save keywords first");
        if (
          !(
            await q(
              "update user_agents set last_run_at=now() where user_id=$1 and (last_run_at is null or last_run_at<now()-interval '1 minute') returning id",
              id,
            )
          ).length
        )
          return error("Try again in one minute", 429);
        return json(await analyze(q, env, { ...config, email: user.email }, 7));
      }
      if (route === "POST /api/test-email") {
        if (body.email !== user.email) return error("Use your account email");
        return (await send(
          env,
          user.email,
          "NSF Grants Tracker test",
          "Email notifications are connected.",
        ))
          ? json({ success: true })
          : error("Email provider unavailable", 503);
      }
      if (route === "POST /api/grants/refresh")
        return json({ success: true, ...(await refreshNeonGrants(env)) });
      if (route === "POST /api/grants/fetch-historical") {
        if (!user.isAdmin) return error("Admin access required", 403);
        await q(
          "insert into worker_jobs(name,cursor_date) values('history','2023-01-01') on conflict(name) do nothing",
        );
        return json(
          { success: true, message: "Historical import queued" },
          202,
        );
      }
      return error("Not found", 404);
    });
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return error("Invalid request");
    console.error("API failure", e.name, e.code || "unknown");
    return error("Service unavailable", 503);
  }
}
export const jobs = (env) =>
  database(env, async (q) => {
    await q("delete from user_sessions where expires_at<=now()");
    await q(
      "delete from login_challenges where created_at<now()-interval '1 hour'",
    );
    await backfill(q);
    if (env.ALERTS_ENABLED === "true") await scheduledAlerts(q, env);
  });
