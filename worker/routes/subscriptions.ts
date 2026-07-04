import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema";
import { getSubscriptionOverview, subscriptionPlans } from "../domain/subscriptions";
import { errorResponse } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import type { AppEnv } from "../types";

export const subscriptionRoutes = new Hono<AppEnv>();
subscriptionRoutes.use("*", requireAuth, requireRole("host", "admin"));

const paidPlanSchema = z.enum(["standard", "agency", "enterprise"]);
const proofExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

subscriptionRoutes.get("/", async c => {
  const overview = await getSubscriptionOverview(c.env, c.get("user"));
  return c.json({ data: { ...overview, plans: subscriptionPlans, paymentNumber: "0111504303" } });
});

subscriptionRoutes.post("/payments", async c => {
  const user = c.get("user");
  if (user.role === "admin") return errorResponse(c, "Administrators already have unlimited listings", 422);
  const body = await c.req.parseBody();
  const plan = paidPlanSchema.safeParse(body.plan);
  if (!plan.success) return errorResponse(c, "Choose a paid subscription plan", 422);
  const transactionCode = String(body.transactionCode ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{8,20}$/.test(transactionCode)) {
    return errorResponse(c, "The M-Pesa transaction code must contain 8–20 letters or numbers", 422);
  }
  const proof = body.proof;
  if (!(proof instanceof File)) return errorResponse(c, "Upload your M-Pesa payment proof", 422);
  const extension = proofExtensions[proof.type];
  if (!extension) return errorResponse(c, "Proof must be a JPG, PNG, WebP, or PDF file", 415);
  if (proof.size > 5 * 1024 * 1024) return errorResponse(c, "Payment proof must be smaller than 5 MB", 413);

  const db = drizzle(c.env.DB);
  const [pending, duplicate] = await Promise.all([
    db.select({ id: schema.subscriptionPayments.id }).from(schema.subscriptionPayments).where(and(
      eq(schema.subscriptionPayments.userId, user.id),
      eq(schema.subscriptionPayments.status, "pending"),
    )).get(),
    db.select({ id: schema.subscriptionPayments.id }).from(schema.subscriptionPayments)
      .where(eq(schema.subscriptionPayments.transactionCode, transactionCode)).get(),
  ]);
  if (pending) return errorResponse(c, "You already have a payment awaiting review", 409);
  if (duplicate) return errorResponse(c, "This M-Pesa transaction code has already been submitted", 409);

  const id = crypto.randomUUID();
  const proofKey = `subscriptions/${user.id}/${id}.${extension}`;
  await c.env.IMAGES.put(proofKey, proof.stream(), {
    httpMetadata: { contentType: proof.type, cacheControl: "private, no-store" },
  });
  try {
    await db.insert(schema.subscriptionPayments).values({
      id,
      userId: user.id,
      plan: plan.data,
      amount: subscriptionPlans[plan.data].price,
      transactionCode,
      proofKey,
      proofContentType: proof.type,
      status: "pending",
      submittedAt: new Date(),
    });
  } catch (error) {
    await c.env.IMAGES.delete(proofKey);
    throw error;
  }
  return c.json({ data: { id, status: "pending" } }, 201);
});

export async function listSubscriptionPayments(db: ReturnType<typeof drizzle>) {
  return db.select({
    id: schema.subscriptionPayments.id,
    userId: schema.subscriptionPayments.userId,
    hostName: schema.users.name,
    hostEmail: schema.users.email,
    plan: schema.subscriptionPayments.plan,
    amount: schema.subscriptionPayments.amount,
    transactionCode: schema.subscriptionPayments.transactionCode,
    proofContentType: schema.subscriptionPayments.proofContentType,
    status: schema.subscriptionPayments.status,
    rejectionReason: schema.subscriptionPayments.rejectionReason,
    submittedAt: schema.subscriptionPayments.submittedAt,
    reviewedAt: schema.subscriptionPayments.reviewedAt,
  }).from(schema.subscriptionPayments)
    .innerJoin(schema.users, eq(schema.subscriptionPayments.userId, schema.users.id))
    .orderBy(desc(schema.subscriptionPayments.submittedAt)).limit(200);
}
