import { and, eq, gte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import * as schema from "../db/schema";
import { hashToken, passwordChallenge, storePasswordProof, verifyPasswordProof } from "../lib/auth";
import { errorResponse } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import type { AppEnv, AuthUser } from "../types";

export const authRoutes = new Hono<AppEnv>();
const emailSchema = z.email().transform(value => value.trim().toLowerCase());
const passwordProofSchema = z.string().regex(/^[a-f0-9]{64}$/);
const passwordIterations = 210_000;

async function createSession(c: Parameters<typeof setCookie>[0], db: ReturnType<typeof drizzle>, user: AuthUser) {
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  await db.insert(schema.sessions).values({
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: await hashToken(token),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14),
  });
  setCookie(c, "keja_session", token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === "https:",
    sameSite: "Lax",
    maxAge: 60 * 60 * 24 * 14,
    path: "/",
  });
}

authRoutes.post("/password-challenge", async c => {
  const parsed = z.object({ email: emailSchema }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, "Enter a valid email", 422);
  const row = await drizzle(c.env.DB).select({ passwordHash: schema.users.passwordHash })
    .from(schema.users).where(eq(schema.users.email, parsed.data.email)).get();
  const challenge = row && passwordChallenge(row.passwordHash);
  return c.json({ data: challenge ?? { salt: crypto.randomUUID(), iterations: passwordIterations } });
});

authRoutes.post("/register", async c => {
  const parsed = z.object({
    email: emailSchema,
    passwordProof: passwordProofSchema,
    passwordSalt: z.string().min(8).max(100),
    passwordIterations: z.literal(passwordIterations),
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(7).max(30).optional(),
    role: z.enum(["tenant", "host"]).default("tenant"),
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422, parsed.error.flatten());

  const db = drizzle(c.env.DB);
  const existing = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, parsed.data.email)).get();
  if (existing) return errorResponse(c, "Email is already registered", 409);

  const user: AuthUser = {
    id: crypto.randomUUID(),
    name: parsed.data.name,
    email: parsed.data.email,
    role: parsed.data.role,
  };
  await db.insert(schema.users).values({
    ...user,
    phone: parsed.data.phone,
    passwordHash: await storePasswordProof(
      parsed.data.passwordProof,
      parsed.data.passwordSalt,
      parsed.data.passwordIterations,
    ),
    createdAt: new Date(),
  });
  await createSession(c, db, user);
  return c.json({ data: user }, 201);
});

authRoutes.post("/login", async c => {
  const parsed = z.object({ email: emailSchema, passwordProof: passwordProofSchema })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, "Invalid email or password", 401);

  const db = drizzle(c.env.DB);
  const row = await db.select().from(schema.users).where(eq(schema.users.email, parsed.data.email)).get();
  if (!row || row.status !== "active" || !(await verifyPasswordProof(parsed.data.passwordProof, row.passwordHash))) {
    return errorResponse(c, "Invalid email or password", 401);
  }

  const user: AuthUser = { id: row.id, name: row.name, email: row.email, role: row.role };
  await createSession(c, db, user);
  return c.json({ data: user });
});

authRoutes.get("/me", async c => {
  const token = getCookie(c, "keja_session");
  if (!token) return c.json({ data: null });
  const row = await drizzle(c.env.DB).select({
    id: schema.users.id, name: schema.users.name, email: schema.users.email,
    role: schema.users.role, status: schema.users.status,
  }).from(schema.sessions).innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.tokenHash, await hashToken(token)), gte(schema.sessions.expiresAt, new Date()))).get();
  if (!row || row.status !== "active") {
    deleteCookie(c, "keja_session", { path: "/" });
    return c.json({ data: null });
  }
  return c.json({ data: { id: row.id, name: row.name, email: row.email, role: row.role } });
});

authRoutes.post("/logout", requireAuth, async c => {
  const token = getCookie(c, "keja_session");
  if (token) await drizzle(c.env.DB).delete(schema.sessions).where(eq(schema.sessions.tokenHash, await hashToken(token)));
  deleteCookie(c, "keja_session", { path: "/" });
  return c.body(null, 204);
});
