import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import * as schema from "../db/schema";
import type { AppEnv } from "../types";

export const seoRoutes = new Hono<AppEnv>();
const publicOrigin = "https://keja.streamhubs.xyz";

seoRoutes.get("/googlecf3dccd0c977b2be.html", c =>
  c.text("google-site-verification: googlecf3dccd0c977b2be.html", 200, {
    "content-type": "text/plain; charset=UTF-8",
    "cache-control": "public, max-age=86400",
  }));

function escapeXml(value: string) {
  return value.replace(/[<>&'"]/g, character => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    "\"": "&quot;",
  })[character]!);
}

seoRoutes.get("/robots.txt", c => {
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /dashboard",
    "Disallow: /admin",
    "Disallow: /favourites",
    "Disallow: /notifications",
    `Sitemap: ${publicOrigin}/sitemap.xml`,
    "",
  ].join("\n");
  return c.text(body, 200, {
    "content-type": "text/plain; charset=UTF-8",
    "cache-control": "public, max-age=3600",
  });
});

seoRoutes.get("/sitemap.xml", async c => {
  const properties = await drizzle(c.env.DB).select({
    id: schema.properties.id,
    updatedAt: schema.properties.updatedAt,
  }).from(schema.properties)
    .where(eq(schema.properties.status, "verified"))
    .orderBy(desc(schema.properties.updatedAt))
    .limit(49_000);
  const staticUrls = [
    { path: "/", changefreq: "daily", priority: "1.0" },
    { path: "/explore", changefreq: "daily", priority: "0.9" },
  ];
  const urls = [
    ...staticUrls.map(item => [
      "  <url>",
      `    <loc>${escapeXml(`${publicOrigin}${item.path}`)}</loc>`,
      `    <changefreq>${item.changefreq}</changefreq>`,
      `    <priority>${item.priority}</priority>`,
      "  </url>",
    ].join("\n")),
    ...properties.map(property => [
      "  <url>",
      `    <loc>${escapeXml(`${publicOrigin}/property/${property.id}`)}</loc>`,
      `    <lastmod>${property.updatedAt.toISOString()}</lastmod>`,
      "    <changefreq>weekly</changefreq>",
      "    <priority>0.8</priority>",
      "  </url>",
    ].join("\n")),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  return c.body(xml, 200, {
    "content-type": "application/xml; charset=UTF-8",
    "cache-control": "public, max-age=3600",
  });
});
