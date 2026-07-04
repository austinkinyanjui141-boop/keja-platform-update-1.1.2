import { and, asc, desc, eq, gte, inArray, like, lte, or, type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import * as schema from "../db/schema";
import { propertyPatchSchema, propertySchema } from "../domain/validation";
import { canActivateListing, subscriptionPlans } from "../domain/subscriptions";
import { errorResponse, extensionFor, imageUrl, parsePositiveInt } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import type { AppEnv } from "../types";

export const propertyRoutes = new Hono<AppEnv>();
export const imageRoutes = new Hono<AppEnv>();

export const summarySelection = {
  id: schema.properties.id,
  hostId: schema.properties.hostId,
  title: schema.properties.title,
  description: schema.properties.description,
  price: schema.properties.price,
  previousPrice: schema.properties.previousPrice,
  listingType: schema.properties.listingType,
  propertyType: schema.properties.propertyType,
  bedrooms: schema.properties.bedrooms,
  bathrooms: schema.properties.bathrooms,
  squareFeet: schema.properties.squareFeet,
  estate: schema.properties.estate,
  town: schema.properties.town,
  county: schema.properties.county,
  approximateLocation: schema.properties.approximateLocation,
  status: schema.properties.status,
  maxGuests: schema.properties.maxGuests,
  cleaningFee: schema.properties.cleaningFee,
  checkInTime: schema.properties.checkInTime,
  checkOutTime: schema.properties.checkOutTime,
  minimumNights: schema.properties.minimumNights,
  houseRules: schema.properties.houseRules,
  isFeatured: schema.properties.isFeatured,
  views: schema.properties.views,
  createdAt: schema.properties.createdAt,
  updatedAt: schema.properties.updatedAt,
  image: sql<string | null>`(
    select object_key from property_images
    where property_id = ${sql.raw('"properties"."id"')}
    order by position asc limit 1
  )`,
  rating: sql<number>`coalesce((select avg(overall) from reviews where property_id = ${sql.raw('"properties"."id"')}), 0)`,
  reviewCount: sql<number>`(select count(*) from reviews where property_id = ${sql.raw('"properties"."id"')})`,
  favouriteCount: sql<number>`(select count(*) from favourites where property_id = ${sql.raw('"properties"."id"')})`,
  inquiryCount: sql<number>`(select count(*) from inquiries where property_id = ${sql.raw('"properties"."id"')})`,
  hostIdentityVerified: sql<number>`exists(
    select 1 from host_verifications
    where user_id = ${sql.raw('"properties"."host_id"')} and status = 'approved'
  )`,
};

export function mapSummary<T extends { image: string | null; rating: number; hostIdentityVerified: number }>(
  property: T,
): Omit<T, "image" | "rating" | "hostIdentityVerified"> & {
  image: string | null; rating: number; hostIdentityVerified: boolean;
} {
  return {
    ...property,
    image: imageUrl(property.image),
    rating: Number(Number(property.rating).toFixed(1)),
    hostIdentityVerified: Boolean(property.hostIdentityVerified),
  };
}

async function ownedProperty(db: ReturnType<typeof drizzle>, propertyId: string, user: { id: string; role: string }) {
  const property = await db.select().from(schema.properties).where(eq(schema.properties.id, propertyId)).get();
  if (!property || (property.hostId !== user.id && user.role !== "admin")) return null;
  return property;
}

propertyRoutes.get("/amenities", async c => {
  const data = await drizzle(c.env.DB).select().from(schema.amenities).orderBy(asc(schema.amenities.category), asc(schema.amenities.name));
  return c.json({ data });
});

propertyRoutes.get("/", async c => {
  const page = parsePositiveInt(c.req.query("page"), 1);
  const limit = parsePositiveInt(c.req.query("limit"), 12, 24);
  const clauses: SQL[] = [eq(schema.properties.status, "verified")];
  const q = c.req.query("q")?.trim();
  const county = c.req.query("county")?.trim();
  const town = c.req.query("town")?.trim();
  const estate = c.req.query("estate")?.trim();
  const propertyType = c.req.query("propertyType");
  const listingType = c.req.query("listingType");
  const amenities = c.req.query("amenities")?.split(",").filter(Boolean) ?? [];
  const db = drizzle(c.env.DB);

  if (q) clauses.push(or(
    like(schema.properties.title, `%${q}%`),
    like(schema.properties.description, `%${q}%`),
    like(schema.properties.town, `%${q}%`),
    like(schema.properties.estate, `%${q}%`),
    like(schema.properties.county, `%${q}%`),
  )!);
  if (county) clauses.push(eq(schema.properties.county, county));
  if (town) clauses.push(eq(schema.properties.town, town));
  if (estate) clauses.push(eq(schema.properties.estate, estate));
  if (propertyType) clauses.push(eq(schema.properties.propertyType, propertyType));
  if (listingType === "rent" || listingType === "airbnb") clauses.push(eq(schema.properties.listingType, listingType));
  if (c.req.query("minPrice")) clauses.push(gte(schema.properties.price, Number(c.req.query("minPrice")) || 0));
  if (c.req.query("maxPrice")) clauses.push(lte(schema.properties.price, Number(c.req.query("maxPrice")) || Number.MAX_SAFE_INTEGER));
  if (c.req.query("bedrooms")) clauses.push(gte(schema.properties.bedrooms, Number(c.req.query("bedrooms")) || 0));
  if (c.req.query("bathrooms")) clauses.push(gte(schema.properties.bathrooms, Number(c.req.query("bathrooms")) || 0));
  if (c.req.query("featured") === "true") clauses.push(eq(schema.properties.isFeatured, true));
  if (amenities.length) {
    const matching = await db.select({ propertyId: schema.propertyAmenities.propertyId })
      .from(schema.propertyAmenities)
      .where(inArray(schema.propertyAmenities.amenityId, amenities))
      .groupBy(schema.propertyAmenities.propertyId)
      .having(sql`count(distinct ${schema.propertyAmenities.amenityId}) = ${amenities.length}`);
    if (!matching.length) return c.json({ data: [], meta: { page, limit, total: 0, pages: 0, hasMore: false } });
    clauses.push(inArray(schema.properties.id, matching.map(row => row.propertyId)));
  }

  const sort = c.req.query("sort");
  const order = sort === "price_asc" ? asc(schema.properties.price)
    : sort === "price_desc" ? desc(schema.properties.price)
      : sort === "trending" ? desc(schema.properties.views)
        : desc(schema.properties.createdAt);
  const where = and(...clauses);
  const [rows, countRow] = await Promise.all([
    db.select(summarySelection).from(schema.properties).where(where).orderBy(order).limit(limit).offset((page - 1) * limit),
    db.select({ count: sql<number>`count(*)` }).from(schema.properties).where(where).get(),
  ]);
  const total = Number(countRow?.count ?? 0);
  return c.json({
    data: rows.map(mapSummary),
    meta: { page, limit, total, pages: Math.ceil(total / limit), hasMore: page * limit < total },
  });
});

propertyRoutes.get("/home/sections", async c => {
  const db = drizzle(c.env.DB);
  const verified = eq(schema.properties.status, "verified");
  const get = (where: SQL, order: SQL, limit = 3, offset = 0) =>
    db.select(summarySelection).from(schema.properties).where(where).orderBy(order).limit(limit).offset(offset);
  const [newest, trending, featured, affordable, airbnb, recent] = await Promise.all([
    get(verified, desc(schema.properties.createdAt)),
    get(verified, desc(schema.properties.views)),
    get(and(verified, eq(schema.properties.isFeatured, true))!, desc(schema.properties.createdAt)),
    get(and(verified, lte(schema.properties.price, 40_000))!, asc(schema.properties.price)),
    get(and(verified, eq(schema.properties.listingType, "airbnb"))!, desc(schema.properties.views)),
    get(verified, desc(schema.properties.createdAt), 3, 3),
  ]);
  return c.json({ data: {
    newest: newest.map(mapSummary), trending: trending.map(mapSummary),
    verified: (featured.length ? featured : newest).map(mapSummary),
    affordable: affordable.map(mapSummary), airbnb: airbnb.map(mapSummary), recent: recent.map(mapSummary),
  } });
});

propertyRoutes.get("/host/mine", requireAuth, requireRole("host", "admin"), async c => {
  const rows = await drizzle(c.env.DB).select(summarySelection).from(schema.properties)
    .where(eq(schema.properties.hostId, c.get("user").id)).orderBy(desc(schema.properties.updatedAt));
  return c.json({ data: rows.map(mapSummary) });
});

propertyRoutes.get("/manage/:id", requireAuth, requireRole("host", "admin"), async c => {
  const db = drizzle(c.env.DB);
  const property = await ownedProperty(db, c.req.param("id"), c.get("user"));
  if (!property) return errorResponse(c, "Property not found", 404);
  const [images, amenityRows] = await Promise.all([
    db.select().from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, property.id)).orderBy(asc(schema.propertyImages.position)),
    db.select({ id: schema.amenities.id, name: schema.amenities.name, category: schema.amenities.category })
      .from(schema.propertyAmenities).innerJoin(schema.amenities, eq(schema.propertyAmenities.amenityId, schema.amenities.id))
      .where(eq(schema.propertyAmenities.propertyId, property.id)),
  ]);
  return c.json({ data: { ...property, images: images.map(item => ({ ...item, url: imageUrl(item.objectKey) })), amenities: amenityRows } });
});

propertyRoutes.get("/:id", async c => {
  const db = drizzle(c.env.DB);
  const property = await db.select(summarySelection).from(schema.properties)
    .where(and(eq(schema.properties.id, c.req.param("id")), eq(schema.properties.status, "verified"))).get();
  if (!property) return errorResponse(c, "Property not found", 404);

  const [images, amenityRows, reviewRows, host] = await Promise.all([
    db.select().from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, property.id)).orderBy(asc(schema.propertyImages.position)),
    db.select({ id: schema.amenities.id, name: schema.amenities.name, category: schema.amenities.category })
      .from(schema.propertyAmenities).innerJoin(schema.amenities, eq(schema.propertyAmenities.amenityId, schema.amenities.id))
      .where(eq(schema.propertyAmenities.propertyId, property.id)),
    db.select({
      id: schema.reviews.id, water: schema.reviews.water, electricity: schema.reviews.electricity,
      security: schema.reviews.security, noise: schema.reviews.noise, roads: schema.reviews.roads,
      internet: schema.reviews.internet, overall: schema.reviews.overall, comment: schema.reviews.comment,
      createdAt: schema.reviews.createdAt, userName: schema.users.name,
    }).from(schema.reviews).innerJoin(schema.users, eq(schema.reviews.userId, schema.users.id))
      .where(eq(schema.reviews.propertyId, property.id)).orderBy(desc(schema.reviews.createdAt)).limit(20),
    db.select({
      id: schema.users.id,
      name: schema.users.name,
      phone: schema.users.phone,
      identityVerified: sql<number>`exists(
        select 1 from host_verifications
        where user_id = ${schema.users.id} and status = 'approved'
      )`,
    }).from(schema.users).where(eq(schema.users.id, property.hostId)).get(),
  ]);
  await db.update(schema.properties).set({ views: sql`${schema.properties.views} + 1` }).where(eq(schema.properties.id, property.id));
  return c.json({
    data: {
      ...mapSummary(property),
      views: property.views + 1,
      images: images.map(item => ({ ...item, url: imageUrl(item.objectKey) })),
      amenities: amenityRows,
      reviews: reviewRows,
      host: host ? { ...host, identityVerified: Boolean(host.identityVerified) } : null,
    },
  });
});

propertyRoutes.post("/", requireAuth, requireRole("host", "admin"), async c => {
  const parsed = propertySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422, parsed.error.flatten());
  const { amenityIds, ...values } = parsed.data;
  const now = new Date();
  const id = crypto.randomUUID();
  const db = drizzle(c.env.DB);
  const quota = await canActivateListing(c.env, c.get("user"));
  if (!quota.allowed) {
    return errorResponse(c, `Your ${subscriptionPlans[quota.plan].name} plan allows ${quota.limit} active listings. Pause a listing or upgrade your plan.`, 409);
  }
  await db.insert(schema.properties).values({
    id, hostId: c.get("user").id, ...values,
    status: "pending", createdAt: now, updatedAt: now,
  });
  if (amenityIds.length) await db.insert(schema.propertyAmenities).values(amenityIds.map(amenityId => ({ propertyId: id, amenityId })));
  return c.json({ data: { id } }, 201);
});

propertyRoutes.patch("/:id", requireAuth, requireRole("host", "admin"), async c => {
  const parsed = propertyPatchSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return errorResponse(c, parsed.error.issues[0].message, 422, parsed.error.flatten());
  const db = drizzle(c.env.DB);
  const current = await ownedProperty(db, c.req.param("id"), c.get("user"));
  if (!current) return errorResponse(c, "Property not found", 404);
  const { amenityIds, ...patch } = parsed.data;
  const activeStatuses = ["pending", "verified", "reported"];
  if (patch.status && activeStatuses.includes(patch.status) && !activeStatuses.includes(current.status)) {
    const quota = await canActivateListing(c.env, c.get("user"), current.id);
    if (!quota.allowed) {
      return errorResponse(c, `Your ${subscriptionPlans[quota.plan].name} plan allows ${quota.limit} active listings. Pause another listing or upgrade your plan.`, 409);
    }
  }
  const update = {
    ...patch,
    ...(patch.price && patch.price !== current.price ? { previousPrice: current.price } : {}),
    updatedAt: new Date(),
  };
  await db.update(schema.properties).set(update).where(eq(schema.properties.id, current.id));
  if (amenityIds) {
    await db.delete(schema.propertyAmenities).where(eq(schema.propertyAmenities.propertyId, current.id));
    if (amenityIds.length) await db.insert(schema.propertyAmenities).values(amenityIds.map(amenityId => ({ propertyId: current.id, amenityId })));
  }

  const favouriteUsers = await db.select({ userId: schema.favourites.userId }).from(schema.favourites).where(eq(schema.favourites.propertyId, current.id));
  if (favouriteUsers.length && patch.price && patch.price !== current.price) {
    await db.insert(schema.notifications).values(favouriteUsers.map(({ userId }) => ({
      id: crypto.randomUUID(), userId, type: "price_change",
      title: "A saved home changed price", body: `${current.title} is now KSh ${patch.price!.toLocaleString()}.`,
      createdAt: new Date(),
    })));
  }
  if (favouriteUsers.length && patch.status === "pending" && ["paused", "rented"].includes(current.status)) {
    await db.insert(schema.notifications).values(favouriteUsers.map(({ userId }) => ({
      id: crypto.randomUUID(), userId, type: "availability",
      title: "A saved home may be available again", body: `${current.title} has been submitted as available.`,
      createdAt: new Date(),
    })));
  }
  return c.json({ data: { id: current.id } });
});

propertyRoutes.delete("/:id", requireAuth, requireRole("host", "admin"), async c => {
  const db = drizzle(c.env.DB);
  const property = await ownedProperty(db, c.req.param("id"), c.get("user"));
  if (!property) return errorResponse(c, "Property not found", 404);
  const images = await db.select({ objectKey: schema.propertyImages.objectKey }).from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, property.id));
  await Promise.all(images.filter(item => !/^https?:\/\//.test(item.objectKey)).map(item => c.env.IMAGES.delete(item.objectKey)));
  await db.delete(schema.reports).where(eq(schema.reports.propertyId, property.id));
  await db.delete(schema.properties).where(eq(schema.properties.id, property.id));
  return c.body(null, 204);
});

propertyRoutes.post("/:id/images", requireAuth, requireRole("host", "admin"), async c => {
  const db = drizzle(c.env.DB);
  const property = await ownedProperty(db, c.req.param("id"), c.get("user"));
  if (!property) return errorResponse(c, "Property not found", 404);
  const existing = await db.select().from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, property.id));
  const body = await c.req.parseBody({ all: true });
  const files = (Array.isArray(body.images) ? body.images : [body.images]).filter((item): item is File => item instanceof File);
  if (!files.length) return errorResponse(c, "Select at least one image", 422);
  if (existing.length + files.length > 8) return errorResponse(c, "A listing can have at most 8 images", 422);

  const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
  for (const file of files) {
    if (!allowed.has(file.type)) return errorResponse(c, "Images must be JPEG, PNG, WebP, or AVIF", 415);
    if (file.size > 5 * 1024 * 1024) return errorResponse(c, "Each image must be smaller than 5 MB", 413);
  }

  const created = [];
  for (const [offset, file] of files.entries()) {
    const id = crypto.randomUUID();
    const key = `properties/${property.id}/${id}.${extensionFor(file.type)}`;
    await c.env.IMAGES.put(key, file.stream(), { httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" } });
    const record = { id, propertyId: property.id, objectKey: key, alt: property.title, position: existing.length + offset };
    await db.insert(schema.propertyImages).values(record);
    created.push({ ...record, url: imageUrl(key) });
  }
  return c.json({ data: created }, 201);
});

propertyRoutes.delete("/:propertyId/images/:imageId", requireAuth, requireRole("host", "admin"), async c => {
  const db = drizzle(c.env.DB);
  const property = await ownedProperty(db, c.req.param("propertyId"), c.get("user"));
  if (!property) return errorResponse(c, "Property not found", 404);
  const image = await db.select().from(schema.propertyImages).where(and(
    eq(schema.propertyImages.id, c.req.param("imageId")),
    eq(schema.propertyImages.propertyId, property.id),
  )).get();
  if (!image) return errorResponse(c, "Image not found", 404);
  if (!/^https?:\/\//.test(image.objectKey)) await c.env.IMAGES.delete(image.objectKey);
  await db.delete(schema.propertyImages).where(eq(schema.propertyImages.id, image.id));
  return c.body(null, 204);
});

imageRoutes.get("/*", async c => {
  const key = c.req.path.replace(/^\/api\/images\//, "").split("/").map(decodeURIComponent).join("/");
  if (key.startsWith("subscriptions/") || key.startsWith("verification/")) {
    return errorResponse(c, "Image not found", 404);
  }
  const object = await c.env.IMAGES.get(key);
  if (!object) return errorResponse(c, "Image not found", 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  return new Response(object.body, { headers });
});
