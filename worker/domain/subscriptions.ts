import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "../db/schema";
import type { AppBindings, AuthUser } from "../types";

export const subscriptionPlans = {
  starter: { name: "Starter", price: 0, listingLimit: 3 },
  standard: { name: "Standard", price: 800, listingLimit: 10 },
  agency: { name: "Agency", price: 3_500, listingLimit: 50 },
  enterprise: { name: "Enterprise", price: 7_500, listingLimit: 150 },
} as const;

export type SubscriptionPlan = keyof typeof subscriptionPlans;
export type PaidSubscriptionPlan = Exclude<SubscriptionPlan, "starter">;

const activeStatuses = ["pending", "verified", "reported"] as const;

export async function expireSubscriptionIfNeeded(env: AppBindings, user: AuthUser) {
  if (user.role === "admin") return;
  const db = drizzle(env.DB);
  const subscription = await db.select().from(schema.hostSubscriptions)
    .where(and(
      eq(schema.hostSubscriptions.userId, user.id),
      eq(schema.hostSubscriptions.status, "active"),
    )).get();
  const now = new Date();
  if (!subscription?.expiresAt || subscription.expiresAt > now) return;

  const activeListings = await db.select({ id: schema.properties.id })
    .from(schema.properties)
    .where(and(
      eq(schema.properties.hostId, user.id),
      inArray(schema.properties.status, [...activeStatuses]),
    ))
    .orderBy(desc(schema.properties.updatedAt));
  const listingIdsToPause = activeListings.slice(subscriptionPlans.starter.listingLimit).map(item => item.id);
  const cancelSubscription = db.update(schema.hostSubscriptions).set({ status: "cancelled", updatedAt: now }).where(and(
    eq(schema.hostSubscriptions.id, subscription.id),
    eq(schema.hostSubscriptions.status, "active"),
  ));
  const notifyHost = db.insert(schema.notifications).values({
    id: crypto.randomUUID(),
    userId: user.id,
    type: "subscription_expired",
    title: "Your subscription has expired",
    body: listingIdsToPause.length
      ? `Your account is back on Starter. ${listingIdsToPause.length} listing${listingIdsToPause.length === 1 ? " was" : "s were"} paused to fit the 3-listing limit.`
      : "Your account is now back on the free Starter plan.",
    createdAt: now,
  });
  if (listingIdsToPause.length) {
    const pauseListings = db.update(schema.properties).set({ status: "paused", updatedAt: now })
      .where(inArray(schema.properties.id, listingIdsToPause));
    await db.batch([cancelSubscription, pauseListings, notifyHost]);
  } else {
    await db.batch([cancelSubscription, notifyHost]);
  }
}

export async function getSubscriptionOverview(env: AppBindings, user: AuthUser) {
  await expireSubscriptionIfNeeded(env, user);
  const db = drizzle(env.DB);
  const [subscription, activeCountRow, latestPayment] = await Promise.all([
    user.role === "admin" ? Promise.resolve(undefined) : db.select().from(schema.hostSubscriptions)
      .where(and(
        eq(schema.hostSubscriptions.userId, user.id),
        eq(schema.hostSubscriptions.status, "active"),
      )).get(),
    db.select({ value: sql<number>`count(*)` })
      .from(schema.properties)
      .where(and(
        eq(schema.properties.hostId, user.id),
        inArray(schema.properties.status, [...activeStatuses]),
      )).get(),
    user.role === "admin" ? Promise.resolve(undefined) : db.select({
      id: schema.subscriptionPayments.id,
      plan: schema.subscriptionPayments.plan,
      amount: schema.subscriptionPayments.amount,
      transactionCode: schema.subscriptionPayments.transactionCode,
      status: schema.subscriptionPayments.status,
      rejectionReason: schema.subscriptionPayments.rejectionReason,
      submittedAt: schema.subscriptionPayments.submittedAt,
      reviewedAt: schema.subscriptionPayments.reviewedAt,
    }).from(schema.subscriptionPayments)
      .where(eq(schema.subscriptionPayments.userId, user.id))
      .orderBy(desc(schema.subscriptionPayments.submittedAt)).limit(1).get(),
  ]);
  const plan: SubscriptionPlan = user.role === "admin" ? "enterprise" : subscription?.plan ?? "starter";
  return {
    plan,
    activeListings: Number(activeCountRow?.value ?? 0),
    listingLimit: user.role === "admin" ? null : subscriptionPlans[plan].listingLimit,
    expiresAt: user.role === "admin" ? null : subscription?.expiresAt ?? null,
    subscriptionStatus: user.role === "admin" ? "active" as const : subscription?.status ?? "active" as const,
    isAdminExempt: user.role === "admin",
    latestPayment: latestPayment ?? null,
  };
}

export async function canActivateListing(
  env: AppBindings,
  user: AuthUser,
  excludePropertyId?: string,
) {
  if (user.role === "admin") return { allowed: true, plan: "enterprise" as SubscriptionPlan, limit: null };
  await expireSubscriptionIfNeeded(env, user);
  const db = drizzle(env.DB);
  const subscription = await db.select({
    plan: schema.hostSubscriptions.plan,
  }).from(schema.hostSubscriptions).where(and(
    eq(schema.hostSubscriptions.userId, user.id),
    eq(schema.hostSubscriptions.status, "active"),
  )).get();
  const plan: SubscriptionPlan = subscription?.plan ?? "starter";
  const limit = subscriptionPlans[plan].listingLimit;
  if (limit === null) return { allowed: true, plan, limit };
  const clauses = [
    eq(schema.properties.hostId, user.id),
    inArray(schema.properties.status, [...activeStatuses]),
  ];
  if (excludePropertyId) clauses.push(ne(schema.properties.id, excludePropertyId));
  const count = await db.select({ value: sql<number>`count(*)` }).from(schema.properties)
    .where(and(...clauses)).get();
  return { allowed: Number(count?.value ?? 0) < limit, plan, limit };
}
