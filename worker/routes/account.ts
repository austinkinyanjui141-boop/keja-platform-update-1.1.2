import { and, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema";
import { inquirySchema, reportSchema, reviewSchema } from "../domain/validation";
import { errorResponse } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import type { AppEnv } from "../types";
import { mapSummary, summarySelection } from "./properties";

export const accountRoutes = new Hono<AppEnv>();
accountRoutes.use("*", requireAuth);

accountRoutes.get("/favourites", async c => {
  const rows = await drizzle(c.env.DB).select(summarySelection)
    .from(schema.favourites)
    .innerJoin(schema.properties, eq(schema.favourites.propertyId, schema.properties.id))
    .where(eq(schema.favourites.userId, c.get("user").id))
    .orderBy(desc(schema.favourites.createdAt));
  return c.json({ data: rows.map(mapSummary) });
});

accountRoutes.post("/favourites/:propertyId", async c => {
  const db = drizzle(c.env.DB);
  const property = await db.select({ id: schema.properties.id }).from(schema.properties)
    .where(and(eq(schema.properties.id, c.req.param("propertyId")), eq(schema.properties.status, "verified"))).get();
  if (!property) return errorResponse(c, "Property not found", 404);
  await db.insert(schema.favourites).values({
    userId: c.get("user").id, propertyId: property.id, createdAt: new Date(),
  }).onConflictDoNothing();
  return c.json({ data: { saved: true } }, 201);
});

accountRoutes.delete("/favourites/:propertyId", async c => {
  await drizzle(c.env.DB).delete(schema.favourites).where(and(
    eq(schema.favourites.userId, c.get("user").id),
    eq(schema.favourites.propertyId, c.req.param("propertyId")),
  ));
  return c.body(null, 204);
});

accountRoutes.post("/properties/:propertyId/reviews", async c => {
  const parsed = reviewSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422, parsed.error.flatten());
  const db = drizzle(c.env.DB);
  const property = await db.select({ id: schema.properties.id, hostId: schema.properties.hostId }).from(schema.properties)
    .where(and(eq(schema.properties.id, c.req.param("propertyId")), eq(schema.properties.status, "verified"))).get();
  if (!property) return errorResponse(c, "Property not found", 404);
  if (property.hostId === c.get("user").id) return errorResponse(c, "Hosts cannot review their own property area", 403);
  await db.insert(schema.reviews).values({
    id: crypto.randomUUID(), userId: c.get("user").id, propertyId: property.id,
    ...parsed.data, createdAt: new Date(),
  }).onConflictDoUpdate({
    target: [schema.reviews.userId, schema.reviews.propertyId],
    set: { ...parsed.data, createdAt: new Date() },
  });
  return c.json({ data: { reviewed: true } }, 201);
});

accountRoutes.post("/properties/:propertyId/reports", async c => {
  const parsed = reportSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422, parsed.error.flatten());
  const db = drizzle(c.env.DB);
  const property = await db.select({ id: schema.properties.id, title: schema.properties.title }).from(schema.properties)
    .where(eq(schema.properties.id, c.req.param("propertyId"))).get();
  if (!property) return errorResponse(c, "Property not found", 404);
  await db.insert(schema.reports).values({
    id: crypto.randomUUID(), userId: c.get("user").id, propertyId: property.id,
    ...parsed.data, createdAt: new Date(),
  });
  return c.json({ data: { reported: true, message: "Thank you. Our trust team will review this listing." } }, 201);
});

accountRoutes.post("/properties/:propertyId/inquiries", async c => {
  const parsed = inquirySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422, parsed.error.flatten());
  const db = drizzle(c.env.DB);
  const property = await db.select({ id: schema.properties.id, title: schema.properties.title, hostId: schema.properties.hostId })
    .from(schema.properties).where(and(eq(schema.properties.id, c.req.param("propertyId")), eq(schema.properties.status, "verified"))).get();
  if (!property) return errorResponse(c, "Property not found", 404);
  if (property.hostId === c.get("user").id) return errorResponse(c, "You own this listing", 422);
  const id = crypto.randomUUID();
  await db.insert(schema.inquiries).values({
    id, propertyId: property.id, tenantId: c.get("user").id, hostId: property.hostId,
    ...parsed.data, createdAt: new Date(),
  });
  await db.insert(schema.notifications).values({
    id: crypto.randomUUID(), userId: property.hostId, type: "inquiry",
    title: "New property inquiry", body: `${c.get("user").name} asked about ${property.title}.`,
    createdAt: new Date(),
  });
  return c.json({ data: { id } }, 201);
});

accountRoutes.get("/host/inquiries", requireRole("host", "admin"), async c => {
  const rows = await drizzle(c.env.DB).select({
    id: schema.inquiries.id, propertyId: schema.inquiries.propertyId, propertyTitle: schema.properties.title,
    tenantName: schema.users.name, tenantEmail: schema.users.email, message: schema.inquiries.message,
    phone: schema.inquiries.phone, hostReply: schema.inquiries.hostReply, repliedAt: schema.inquiries.repliedAt,
    status: schema.inquiries.status, createdAt: schema.inquiries.createdAt,
  }).from(schema.inquiries)
    .innerJoin(schema.properties, eq(schema.inquiries.propertyId, schema.properties.id))
    .innerJoin(schema.users, eq(schema.inquiries.tenantId, schema.users.id))
    .where(eq(schema.inquiries.hostId, c.get("user").id))
    .orderBy(desc(schema.inquiries.createdAt));
  return c.json({ data: rows });
});

accountRoutes.patch("/host/inquiries/:id", requireRole("host", "admin"), async c => {
  const parsed = z.object({ status: z.enum(["read", "closed"]) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, "Invalid inquiry status", 422);
  const result = await drizzle(c.env.DB).update(schema.inquiries).set(parsed.data).where(and(
    eq(schema.inquiries.id, c.req.param("id")),
    eq(schema.inquiries.hostId, c.get("user").id),
  ));
  return c.json({ data: { updated: result.meta.changes > 0 } });
});

accountRoutes.post("/host/inquiries/:id/reply", requireRole("host", "admin"), async c => {
  const parsed = z.object({ message: z.string().trim().min(2).max(1000) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0]?.message || "Write a reply", 422);
  const db = drizzle(c.env.DB);
  const inquiry = await db.select({
    id: schema.inquiries.id,
    tenantId: schema.inquiries.tenantId,
    propertyTitle: schema.properties.title,
  }).from(schema.inquiries)
    .innerJoin(schema.properties, eq(schema.inquiries.propertyId, schema.properties.id))
    .where(and(
      eq(schema.inquiries.id, c.req.param("id")),
      eq(schema.inquiries.hostId, c.get("user").id),
    )).get();
  if (!inquiry) return errorResponse(c, "Inquiry not found", 404);

  const repliedAt = new Date();
  await db.update(schema.inquiries).set({
    hostReply: parsed.data.message,
    repliedAt,
    status: "read",
  }).where(eq(schema.inquiries.id, inquiry.id));
  await db.insert(schema.notifications).values({
    id: crypto.randomUUID(),
    userId: inquiry.tenantId,
    type: "inquiry_reply",
    title: `Reply about ${inquiry.propertyTitle}`,
    body: `${c.get("user").name}: ${parsed.data.message}`,
    createdAt: repliedAt,
  });
  return c.json({ data: { replied: true, repliedAt } }, 201);
});

accountRoutes.get("/notifications", async c => {
  const data = await drizzle(c.env.DB).select().from(schema.notifications)
    .where(eq(schema.notifications.userId, c.get("user").id))
    .orderBy(desc(schema.notifications.createdAt)).limit(100);
  return c.json({ data });
});

accountRoutes.patch("/notifications/:id/read", async c => {
  await drizzle(c.env.DB).update(schema.notifications).set({ readAt: new Date() }).where(and(
    eq(schema.notifications.id, c.req.param("id")),
    eq(schema.notifications.userId, c.get("user").id),
  ));
  return c.json({ data: { read: true } });
});

accountRoutes.post("/notifications/read-all", async c => {
  await drizzle(c.env.DB).update(schema.notifications).set({ readAt: new Date() }).where(and(
    eq(schema.notifications.userId, c.get("user").id),
    sql`${schema.notifications.readAt} is null`,
  ));
  return c.json({ data: { read: true } });
});

accountRoutes.get("/saved-searches", async c => {
  const data = await drizzle(c.env.DB).select().from(schema.savedSearches)
    .where(eq(schema.savedSearches.userId, c.get("user").id)).orderBy(desc(schema.savedSearches.createdAt));
  return c.json({ data: data.map(item => ({ ...item, filters: JSON.parse(item.filters) })) });
});

accountRoutes.post("/saved-searches", async c => {
  const parsed = z.object({
    name: z.string().trim().min(2).max(80),
    filters: z.record(z.string(), z.union([z.string(), z.number(), z.array(z.string())])),
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422);
  const id = crypto.randomUUID();
  await drizzle(c.env.DB).insert(schema.savedSearches).values({
    id, userId: c.get("user").id, name: parsed.data.name,
    filters: JSON.stringify(parsed.data.filters), createdAt: new Date(),
  });
  return c.json({ data: { id } }, 201);
});

accountRoutes.delete("/saved-searches/:id", async c => {
  await drizzle(c.env.DB).delete(schema.savedSearches).where(and(
    eq(schema.savedSearches.id, c.req.param("id")),
    eq(schema.savedSearches.userId, c.get("user").id),
  ));
  return c.body(null, 204);
});
