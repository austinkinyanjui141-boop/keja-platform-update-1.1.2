import { and, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema";
import { errorResponse, parsePositiveInt } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import type { AppEnv } from "../types";
import { mapSummary, summarySelection } from "./properties";
import { listSubscriptionPayments } from "./subscriptions";

export const adminRoutes = new Hono<AppEnv>();
adminRoutes.use("*", requireAuth, requireRole("admin"));

adminRoutes.get("/stats", async c => {
  const db = drizzle(c.env.DB);
  const [users, properties, pending, reports] = await Promise.all([
    db.select({ value: sql<number>`count(*)` }).from(schema.users).get(),
    db.select({ value: sql<number>`count(*)` }).from(schema.properties).get(),
    db.select({ value: sql<number>`count(*)` }).from(schema.properties).where(eq(schema.properties.status, "pending")).get(),
    db.select({ value: sql<number>`count(*)` }).from(schema.reports).where(eq(schema.reports.status, "open")).get(),
  ]);
  return c.json({ data: {
    users: Number(users?.value ?? 0), properties: Number(properties?.value ?? 0),
    pending: Number(pending?.value ?? 0), reports: Number(reports?.value ?? 0),
  } });
});

adminRoutes.get("/verifications", async c => {
  const status = c.req.query("status");
  const where = status && ["pending", "approved", "rejected"].includes(status)
    ? eq(schema.hostVerifications.status, status as "pending" | "approved" | "rejected")
    : undefined;
  const data = await drizzle(c.env.DB).select({
    id: schema.hostVerifications.id,
    userId: schema.hostVerifications.userId,
    hostName: schema.users.name,
    hostEmail: schema.users.email,
    phone: schema.hostVerifications.phone,
    idType: schema.hostVerifications.idType,
    status: schema.hostVerifications.status,
    rejectionReason: schema.hostVerifications.rejectionReason,
    submittedAt: schema.hostVerifications.submittedAt,
    reviewedAt: schema.hostVerifications.reviewedAt,
  }).from(schema.hostVerifications)
    .innerJoin(schema.users, eq(schema.hostVerifications.userId, schema.users.id))
    .where(where)
    .orderBy(desc(schema.hostVerifications.submittedAt));
  return c.json({ data });
});

adminRoutes.get("/verifications/:id/document/:kind", async c => {
  const verification = await drizzle(c.env.DB).select().from(schema.hostVerifications)
    .where(eq(schema.hostVerifications.id, c.req.param("id"))).get();
  if (!verification) return errorResponse(c, "Verification request not found", 404);
  const key = c.req.param("kind") === "selfie" ? verification.selfieKey
    : c.req.param("kind") === "identity" ? verification.idDocumentKey : null;
  if (!key) return errorResponse(c, "Document not found", 404);
  const object = await c.env.IMAGES.get(key);
  if (!object) return errorResponse(c, "Document not found", 404);
  const headers = new Headers({ "cache-control": "private, no-store", "content-disposition": "inline" });
  object.writeHttpMetadata(headers);
  return new Response(object.body, { headers });
});

adminRoutes.patch("/verifications/:id", async c => {
  const parsed = z.object({
    status: z.enum(["approved", "rejected"]),
    reason: z.string().trim().max(500).optional(),
  }).superRefine((value, context) => {
    if (value.status === "rejected" && !value.reason) {
      context.addIssue({ code: "custom", path: ["reason"], message: "Give the host a reason for rejection" });
    }
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422);
  const db = drizzle(c.env.DB);
  const verification = await db.select().from(schema.hostVerifications)
    .where(eq(schema.hostVerifications.id, c.req.param("id"))).get();
  if (!verification) return errorResponse(c, "Verification request not found", 404);
  await db.update(schema.hostVerifications).set({
    status: parsed.data.status,
    rejectionReason: parsed.data.status === "rejected" ? parsed.data.reason : null,
    reviewedAt: new Date(),
    reviewedBy: c.get("user").id,
  }).where(eq(schema.hostVerifications.id, verification.id));
  await db.insert(schema.notifications).values({
    id: crypto.randomUUID(),
    userId: verification.userId,
    type: "identity_verification",
    title: parsed.data.status === "approved" ? "Your identity is verified" : "Identity verification needs attention",
    body: parsed.data.status === "approved"
      ? "Your host profile now displays the Identity Verified badge."
      : parsed.data.reason!,
    createdAt: new Date(),
  });
  return c.json({ data: { status: parsed.data.status } });
});

adminRoutes.get("/subscription-payments", async c => {
  return c.json({ data: await listSubscriptionPayments(drizzle(c.env.DB)) });
});

adminRoutes.get("/subscription-payments/:id/proof", async c => {
  const payment = await drizzle(c.env.DB).select({
    proofKey: schema.subscriptionPayments.proofKey,
  }).from(schema.subscriptionPayments)
    .where(eq(schema.subscriptionPayments.id, c.req.param("id"))).get();
  if (!payment) return errorResponse(c, "Subscription payment not found", 404);
  const object = await c.env.IMAGES.get(payment.proofKey);
  if (!object) return errorResponse(c, "Payment proof not found", 404);
  const headers = new Headers({ "cache-control": "private, no-store", "content-disposition": "inline" });
  object.writeHttpMetadata(headers);
  return new Response(object.body, { headers });
});

adminRoutes.patch("/subscription-payments/:id", async c => {
  const parsed = z.object({
    status: z.enum(["approved", "rejected"]),
    reason: z.string().trim().max(500).optional(),
  }).superRefine((value, context) => {
    if (value.status === "rejected" && !value.reason) {
      context.addIssue({ code: "custom", path: ["reason"], message: "A rejection reason is required" });
    }
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422);

  const db = drizzle(c.env.DB);
  const payment = await db.select().from(schema.subscriptionPayments)
    .where(eq(schema.subscriptionPayments.id, c.req.param("id"))).get();
  if (!payment) return errorResponse(c, "Subscription payment not found", 404);
  if (payment.status !== "pending") return errorResponse(c, "This payment has already been reviewed", 409);

  const now = new Date();
  const paymentUpdate = db.update(schema.subscriptionPayments).set({
    status: parsed.data.status,
    rejectionReason: parsed.data.status === "rejected" ? parsed.data.reason : null,
    reviewedAt: now,
    reviewedBy: c.get("user").id,
  }).where(and(
    eq(schema.subscriptionPayments.id, payment.id),
    eq(schema.subscriptionPayments.status, "pending"),
  ));
  const notification = db.insert(schema.notifications).values({
    id: crypto.randomUUID(),
    userId: payment.userId,
    type: parsed.data.status === "approved" ? "subscription_approved" : "subscription_rejected",
    title: parsed.data.status === "approved" ? "Your subscription is active" : "Subscription payment needs attention",
    body: parsed.data.status === "approved"
      ? `Your ${payment.plan[0].toUpperCase() + payment.plan.slice(1)} plan is now active for 30 days.`
      : parsed.data.reason!,
    createdAt: now,
  });
  if (parsed.data.status === "rejected") {
    await db.batch([paymentUpdate, notification]);
    return c.json({ data: { status: "rejected" } });
  }

  const current = await db.select().from(schema.hostSubscriptions)
    .where(eq(schema.hostSubscriptions.userId, payment.userId)).get();
  const base = current?.status === "active" && current.expiresAt && current.expiresAt > now
    ? current.expiresAt
    : now;
  const expiresAt = new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
  const subscription = db.insert(schema.hostSubscriptions).values({
    id: current?.id ?? crypto.randomUUID(),
    userId: payment.userId,
    plan: payment.plan,
    status: "active",
    startedAt: now,
    expiresAt,
    updatedAt: now,
  }).onConflictDoUpdate({
    target: schema.hostSubscriptions.userId,
    set: { plan: payment.plan, status: "active", startedAt: now, expiresAt, updatedAt: now },
  });
  await db.batch([paymentUpdate, subscription, notification]);
  return c.json({ data: { status: "approved", expiresAt } });
});

adminRoutes.get("/users", async c => {
  const page = parsePositiveInt(c.req.query("page"), 1);
  const limit = parsePositiveInt(c.req.query("limit"), 20, 50);
  const q = c.req.query("q")?.trim();
  const where = q ? or(like(schema.users.name, `%${q}%`), like(schema.users.email, `%${q}%`)) : undefined;
  const db = drizzle(c.env.DB);
  const [data, count] = await Promise.all([
    db.select({
      id: schema.users.id, name: schema.users.name, email: schema.users.email, phone: schema.users.phone,
      role: schema.users.role, status: schema.users.status, createdAt: schema.users.createdAt,
      listingCount: sql<number>`(select count(*) from properties where host_id = ${schema.users.id})`,
    }).from(schema.users).where(where).orderBy(desc(schema.users.createdAt)).limit(limit).offset((page - 1) * limit),
    db.select({ value: sql<number>`count(*)` }).from(schema.users).where(where).get(),
  ]);
  return c.json({ data, meta: { page, limit, total: Number(count?.value ?? 0) } });
});

adminRoutes.patch("/users/:id/status", async c => {
  if (c.req.param("id") === c.get("user").id) return errorResponse(c, "You cannot suspend your own account", 422);
  const parsed = z.object({ status: z.enum(["active", "suspended"]) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, "Invalid account status", 422);
  await drizzle(c.env.DB).update(schema.users).set(parsed.data).where(eq(schema.users.id, c.req.param("id")));
  return c.json({ data: { updated: true } });
});

adminRoutes.get("/properties", async c => {
  const clauses: SQL[] = [];
  const status = c.req.query("status");
  if (status && ["pending", "verified", "reported", "paused", "rented", "draft"].includes(status)) {
    clauses.push(eq(schema.properties.status, status as "pending" | "verified" | "reported" | "paused" | "rented" | "draft"));
  }
  const data = await drizzle(c.env.DB).select({
    ...summarySelection,
    hostName: schema.users.name,
    hostEmail: schema.users.email,
  }).from(schema.properties)
    .innerJoin(schema.users, eq(schema.properties.hostId, schema.users.id))
    .where(clauses.length ? and(...clauses) : undefined)
    .orderBy(desc(schema.properties.updatedAt)).limit(100);
  return c.json({ data: data.map(mapSummary) });
});

adminRoutes.patch("/properties/:id/status", async c => {
  const parsed = z.object({ status: z.enum(["verified", "pending", "reported", "paused"]) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, "Invalid listing status", 422);
  const db = drizzle(c.env.DB);
  const property = await db.select().from(schema.properties).where(eq(schema.properties.id, c.req.param("id"))).get();
  if (!property) return errorResponse(c, "Property not found", 404);
  await db.update(schema.properties).set({ status: parsed.data.status, updatedAt: new Date() }).where(eq(schema.properties.id, property.id));
  await db.insert(schema.notifications).values({
    id: crypto.randomUUID(), userId: property.hostId, type: "verification",
    title: parsed.data.status === "verified" ? "Your listing is verified" : "Your listing status changed",
    body: `${property.title} is now ${parsed.data.status}.`, createdAt: new Date(),
  });

  if (parsed.data.status === "verified") {
    const searches = await db.select().from(schema.savedSearches);
    const matches = searches.filter(search => {
      try {
        const filters = JSON.parse(search.filters) as Record<string, string | number>;
        return (!filters.county || filters.county === property.county)
          && (!filters.town || filters.town === property.town)
          && (!filters.propertyType || filters.propertyType === property.propertyType)
          && (!filters.listingType || filters.listingType === property.listingType)
          && (!filters.maxPrice || property.price <= Number(filters.maxPrice))
          && (!filters.minPrice || property.price >= Number(filters.minPrice));
      } catch { return false; }
    });
    if (matches.length) await db.insert(schema.notifications).values(matches.map(search => ({
      id: crypto.randomUUID(), userId: search.userId, type: "saved_search",
      title: "A new home matches your search", body: `${property.title} in ${property.estate}, ${property.town}.`,
      createdAt: new Date(),
    })));
  }
  return c.json({ data: { status: parsed.data.status } });
});

adminRoutes.delete("/properties/:id", async c => {
  const db = drizzle(c.env.DB);
  const property = await db.select().from(schema.properties).where(eq(schema.properties.id, c.req.param("id"))).get();
  if (!property) return errorResponse(c, "Property not found", 404);
  const images = await db.select({ key: schema.propertyImages.objectKey }).from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, property.id));
  await Promise.all(images.filter(item => !/^https?:\/\//.test(item.key)).map(item => c.env.IMAGES.delete(item.key)));
  await db.delete(schema.reports).where(eq(schema.reports.propertyId, property.id));
  await db.delete(schema.properties).where(eq(schema.properties.id, property.id));
  await db.insert(schema.notifications).values({
    id: crypto.randomUUID(), userId: property.hostId, type: "moderation",
    title: "A listing was removed", body: `${property.title} was removed by our trust team.`,
    createdAt: new Date(),
  });
  return c.body(null, 204);
});

adminRoutes.get("/reports", async c => {
  const data = await drizzle(c.env.DB).select({
    id: schema.reports.id, reason: schema.reports.reason, details: schema.reports.details,
    status: schema.reports.status, createdAt: schema.reports.createdAt,
    propertyId: schema.properties.id, propertyTitle: schema.properties.title,
    reporterName: schema.users.name, reporterEmail: schema.users.email,
  }).from(schema.reports)
    .innerJoin(schema.properties, eq(schema.reports.propertyId, schema.properties.id))
    .innerJoin(schema.users, eq(schema.reports.userId, schema.users.id))
    .orderBy(desc(schema.reports.createdAt)).limit(100);
  return c.json({ data });
});

adminRoutes.patch("/reports/:id", async c => {
  const parsed = z.object({
    status: z.enum(["resolved", "dismissed"]),
    markListingReported: z.boolean().optional(),
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, "Invalid report action", 422);
  const db = drizzle(c.env.DB);
  const report = await db.select().from(schema.reports).where(eq(schema.reports.id, c.req.param("id"))).get();
  if (!report) return errorResponse(c, "Report not found", 404);
  await db.update(schema.reports).set({ status: parsed.data.status }).where(eq(schema.reports.id, report.id));
  if (parsed.data.markListingReported) {
    await db.update(schema.properties).set({ status: "reported", updatedAt: new Date() }).where(eq(schema.properties.id, report.propertyId));
  }
  return c.json({ data: { status: parsed.data.status } });
});
