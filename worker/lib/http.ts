import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export function errorResponse(c: Context, message: string, status: ContentfulStatusCode, details?: unknown) {
  return c.json({ error: { message, status, ...(details ? { details } : {}) } }, status);
}

export function parsePositiveInt(value: string | undefined, fallback: number, maximum = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, maximum);
}

export function imageUrl(objectKey: string | null) {
  if (!objectKey) return null;
  return /^https?:\/\//.test(objectKey) ? objectKey : `/api/images/${objectKey.split("/").map(encodeURIComponent).join("/")}`;
}

export function extensionFor(contentType: string) {
  return ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" } as Record<string, string>)[contentType];
}
