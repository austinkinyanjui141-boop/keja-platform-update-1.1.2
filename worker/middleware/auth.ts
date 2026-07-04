import { and, eq, gte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import * as schema from "../db/schema";
import { hashToken } from "../lib/auth";
import { errorResponse } from "../lib/http";
import type { AppEnv } from "../types";

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, "keja_session");
  if (!token) return errorResponse(c, "Authentication required", 401);

  const row = await drizzle(c.env.DB)
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      status: schema.users.status,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(
      eq(schema.sessions.tokenHash, await hashToken(token)),
      gte(schema.sessions.expiresAt, new Date()),
    ))
    .get();

  if (!row || row.status !== "active") return errorResponse(c, "Session expired", 401);
  c.set("user", { id: row.id, name: row.name, email: row.email, role: row.role });
  await next();
};

export const requireRole = (...roles: Array<"tenant" | "host" | "admin">): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    if (!roles.includes(c.get("user").role)) return errorResponse(c, "You do not have permission to perform this action", 403);
    await next();
  };
