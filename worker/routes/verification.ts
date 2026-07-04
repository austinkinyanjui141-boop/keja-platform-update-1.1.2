import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema";
import { errorResponse } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import type { AppEnv } from "../types";

export const verificationRoutes = new Hono<AppEnv>();
verificationRoutes.use("*", requireAuth, requireRole("host", "admin"));

const phoneSchema = z.string().regex(/^\+254(?:7|1)\d{8}$/, "Use a Kenyan number such as +254712345678");
const fileExtension = (type: string) => ({
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
} as Record<string, string>)[type];

verificationRoutes.get("/status", async c => {
  const userId = c.get("user").id;
  const db = drizzle(c.env.DB);
  const verification = await db.select({
    id: schema.hostVerifications.id,
    phone: schema.hostVerifications.phone,
    idType: schema.hostVerifications.idType,
    status: schema.hostVerifications.status,
    rejectionReason: schema.hostVerifications.rejectionReason,
    submittedAt: schema.hostVerifications.submittedAt,
    reviewedAt: schema.hostVerifications.reviewedAt,
  }).from(schema.hostVerifications).where(eq(schema.hostVerifications.userId, userId)).get();
  return c.json({ data: { verification: verification ?? null } });
});

verificationRoutes.post("/submit", async c => {
  const body = await c.req.parseBody();
  const phone = phoneSchema.safeParse(body.phone);
  const idType = z.enum(["national_id", "passport"]).safeParse(body.idType);
  const idDocument = body.idDocument;
  const selfie = body.selfie;
  if (!phone.success) return errorResponse(c, phone.error.issues[0].message, 422);
  if (!idType.success) return errorResponse(c, "Select National ID or passport", 422);
  if (!(idDocument instanceof File) || !(selfie instanceof File)) return errorResponse(c, "ID document and selfie are required", 422);
  const allowedDocuments = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
  const allowedSelfies = new Set(["image/jpeg", "image/png", "image/webp"]);
  if (!allowedDocuments.has(idDocument.type) || !allowedSelfies.has(selfie.type)) return errorResponse(c, "Unsupported document format", 415);
  if (idDocument.size > 5 * 1024 * 1024 || selfie.size > 5 * 1024 * 1024) return errorResponse(c, "Each file must be smaller than 5 MB", 413);

  const db = drizzle(c.env.DB);
  const userId = c.get("user").id;
  const previous = await db.select().from(schema.hostVerifications).where(eq(schema.hostVerifications.userId, userId)).get();
  const idDocumentKey = `verification/${userId}/${crypto.randomUUID()}.${fileExtension(idDocument.type)}`;
  const selfieKey = `verification/${userId}/${crypto.randomUUID()}.${fileExtension(selfie.type)}`;
  await Promise.all([
    c.env.IMAGES.put(idDocumentKey, idDocument.stream(), { httpMetadata: { contentType: idDocument.type } }),
    c.env.IMAGES.put(selfieKey, selfie.stream(), { httpMetadata: { contentType: selfie.type } }),
  ]);
  if (previous) await Promise.all([c.env.IMAGES.delete(previous.idDocumentKey), c.env.IMAGES.delete(previous.selfieKey)]);
  const values = {
    phone: phone.data,
    idType: idType.data, idDocumentKey, selfieKey,
    status: "pending" as const, rejectionReason: null, submittedAt: new Date(), reviewedAt: null, reviewedBy: null,
  };
  await db.insert(schema.hostVerifications).values({ id: previous?.id ?? crypto.randomUUID(), userId, ...values })
    .onConflictDoUpdate({ target: schema.hostVerifications.userId, set: values });
  await db.update(schema.users).set({ phone: phone.data }).where(eq(schema.users.id, userId));
  return c.json({ data: { submitted: true, status: "pending" } }, 201);
});
