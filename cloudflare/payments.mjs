import { createHmac, timingSafeEqual } from "node:crypto";
import { origin, error, json } from "./session.mjs";
import {
  isDisplayablePlan,
  planAvailability,
} from "../shared/planAvailability";

async function square(env, path, body) {
  const host = env.SQUARE_APPLICATION_ID.startsWith("sandbox-")
    ? "connect.squareupsandbox.com"
    : "connect.squareup.com";
  const r = await fetch("https://" + host + "/v2/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + env.SQUARE_ACCESS_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("Square request failed");
  return r.json();
}
export async function payments(q, env, route, req, user) {
  if (route === "GET /api/payments/subscription")
    return json({
      user,
      isActive: user.isSubscriptionActive,
      trialDaysRemaining: user.trialDaysRemaining,
      squareSubscription: null,
    });
  if (route === "GET /api/payments/plans") {
    const plans = await q(
      "select id,name,description,price_monthly,features,is_active from subscription_plans where is_active",
    );
    return json({ plans: plans.filter(isDisplayablePlan) });
  }
  if (route === "POST /api/payments/create-checkout-session") {
    const { planId } = await req.json();
    if (typeof planId !== "string") return error("Invalid plan");
    const [plan] = await q("select * from subscription_plans where id=$1", [
      planId,
    ]);
    if (planAvailability(plan) !== "paid")
      return error("Plan unavailable", 409);
    if (user.subscriptionStatus === "active" && user.isSubscriptionActive)
      return error("Already subscribed", 409);
    if (!env.SQUARE_WEBHOOK_SIGNATURE_KEY)
      return error("Checkout not configured", 503);
    const { payment_link: link } = await square(
      env,
      "online-checkout/payment-links",
      {
        idempotency_key: crypto.randomUUID(),
        order: {
          location_id: env.SQUARE_LOCATION_ID,
          metadata: { userId: user.id, planId },
          line_items: [
            {
              name: plan.name,
              quantity: "1",
              base_price_money: { amount: plan.priceMonthly, currency: "USD" },
            },
          ],
        },
        checkout_options: {
          redirect_url: origin + "/?payment=success",
        },
        pre_populated_data: { buyer_email: user.email },
      },
    );
    return json({ url: link.url, sessionId: link.id });
  }
  if (route !== "POST /api/payments/webhook") return error("Not found", 404);
  const sig = req.headers.get("x-square-hmacsha256-signature");
  if (!sig || !env.SQUARE_WEBHOOK_SIGNATURE_KEY)
    return error("Webhook signature unavailable", 403);
  const raw = await req.text();
  const expected = createHmac("sha256", env.SQUARE_WEBHOOK_SIGNATURE_KEY)
    .update(origin + "/api/payments/webhook" + raw)
    .digest();
  const actual = Buffer.from(sig, "base64");
  if (actual.length !== expected.length || !timingSafeEqual(expected, actual))
    return error("Invalid signature", 403);
  const event = JSON.parse(raw),
    p = event.data?.object?.payment;
  if (
    !["payment.updated", "payment.created", "payment.completed"].includes(
      event.type,
    ) ||
    p?.status !== "COMPLETED"
  )
    return json({ received: true });
  if (!p.id || !p.order_id || p.location_id !== env.SQUARE_LOCATION_ID)
    return error("Invalid payment");
  const { order } = await square(
    env,
    "orders/" + encodeURIComponent(p.order_id),
  );
  const { userId, planId } = order.metadata || {};
  if (!userId || !planId) return json({ received: true });
  const [plan] = await q("select * from subscription_plans where id=$1", [
    planId,
  ]);
  if (
    planAvailability(plan) !== "paid" ||
    p.amount_money?.currency !== "USD" ||
    p.amount_money.amount !== plan.priceMonthly
  )
    return error("Payment mismatch");
  await q(
    `with paid as (insert into webhook_events(id,event_type) values($1,$2) on conflict do nothing returning id)
 update users set subscription_status='active',subscription_id=$1,subscription_ends_at=greatest(now(),subscription_ends_at)+make_interval(months=>$4),updated_at=now() where id=$3 and exists(select 1 from paid)`,
    [p.id, event.type, userId, planId === "yearly" ? 12 : 1],
  );
  return json({ received: true });
}
