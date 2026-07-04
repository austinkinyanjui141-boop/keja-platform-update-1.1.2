import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["tenant", "host", "admin"] }).notNull().default("tenant"),
  status: text("status", { enum: ["active", "suspended"] }).notNull().default("active"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (t) => [uniqueIndex("users_email_idx").on(t.email)]);

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
}, (t) => [index("sessions_user_idx").on(t.userId), uniqueIndex("sessions_token_idx").on(t.tokenHash)]);

export const properties = sqliteTable("properties", {
  id: text("id").primaryKey(),
  hostId: text("host_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  price: integer("price").notNull(),
  listingType: text("listing_type", { enum: ["rent", "airbnb", "sale"] }).notNull(),
  propertyType: text("property_type").notNull(),
  bedrooms: integer("bedrooms").notNull().default(0),
  bathrooms: integer("bathrooms").notNull().default(0),
  squareFeet: integer("square_feet"),
  estate: text("estate").notNull(),
  town: text("town").notNull(),
  county: text("county").notNull(),
  approximateLocation: text("approximate_location"),
  status: text("status", { enum: ["draft", "pending", "verified", "paused", "rented", "reported"] }).notNull().default("pending"),
  maxGuests: integer("max_guests"),
  cleaningFee: integer("cleaning_fee"),
  checkInTime: text("check_in_time"),
  checkOutTime: text("check_out_time"),
  minimumNights: integer("minimum_nights"),
  houseRules: text("house_rules"),
  isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
  previousPrice: integer("previous_price"),
  views: integer("views").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
}, (t) => [
  index("properties_location_idx").on(t.county, t.town, t.estate),
  index("properties_search_idx").on(t.status, t.listingType, t.propertyType),
  index("properties_price_idx").on(t.price),
  index("properties_host_idx").on(t.hostId),
]);

export const propertyImages = sqliteTable("property_images", {
  id: text("id").primaryKey(),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  objectKey: text("object_key").notNull(),
  alt: text("alt"),
  position: integer("position").notNull().default(0),
}, (t) => [index("property_images_property_idx").on(t.propertyId)]);

export const amenities = sqliteTable("amenities", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
}, (t) => [uniqueIndex("amenities_name_idx").on(t.name)]);

export const propertyAmenities = sqliteTable("property_amenities", {
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  amenityId: text("amenity_id").notNull().references(() => amenities.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.propertyId, t.amenityId] })]);

export const reviews = sqliteTable("reviews", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  water: integer("water").notNull(), electricity: integer("electricity").notNull(),
  security: integer("security").notNull(), noise: integer("noise").notNull(),
  roads: integer("roads").notNull(), internet: integer("internet").notNull(),
  overall: real("overall").notNull(), comment: text("comment"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (t) => [uniqueIndex("reviews_user_property_idx").on(t.userId, t.propertyId), index("reviews_property_idx").on(t.propertyId)]);

export const favourites = sqliteTable("favourites", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.propertyId] })]);

export const reports = sqliteTable("reports", {
  id: text("id").primaryKey(), userId: text("user_id").notNull().references(() => users.id),
  propertyId: text("property_id").notNull().references(() => properties.id),
  reason: text("reason").notNull(), details: text("details"),
  status: text("status", { enum: ["open", "resolved", "dismissed"] }).notNull().default("open"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (t) => [index("reports_status_idx").on(t.status)]);

export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(), title: text("title").notNull(), body: text("body").notNull(),
  readAt: integer("read_at", { mode: "timestamp" }), createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (t) => [index("notifications_user_idx").on(t.userId, t.readAt)]);

export const inquiries = sqliteTable("inquiries", {
  id: text("id").primaryKey(),
  propertyId: text("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  tenantId: text("tenant_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  hostId: text("host_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  phone: text("phone"),
  hostReply: text("host_reply"),
  repliedAt: integer("replied_at", { mode: "timestamp" }),
  status: text("status", { enum: ["new", "read", "closed"] }).notNull().default("new"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (t) => [
  index("inquiries_host_idx").on(t.hostId, t.status),
  index("inquiries_tenant_idx").on(t.tenantId),
  index("inquiries_property_idx").on(t.propertyId),
]);

export const savedSearches = sqliteTable("saved_searches", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  filters: text("filters").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (t) => [index("saved_searches_user_idx").on(t.userId)]);

export const hostVerifications = sqliteTable("host_verifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  phone: text("phone").notNull(),
  idType: text("id_type", { enum: ["national_id", "passport"] }).notNull(),
  idDocumentKey: text("id_document_key").notNull(),
  selfieKey: text("selfie_key").notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  submittedAt: integer("submitted_at", { mode: "timestamp" }).notNull(),
  reviewedAt: integer("reviewed_at", { mode: "timestamp" }),
  reviewedBy: text("reviewed_by").references(() => users.id),
}, (t) => [
  uniqueIndex("host_verifications_user_idx").on(t.userId),
  index("host_verifications_status_idx").on(t.status, t.submittedAt),
]);

export const hostSubscriptions = sqliteTable("host_subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  plan: text("plan", { enum: ["starter", "standard", "agency", "enterprise"] }).notNull(),
  status: text("status", { enum: ["active", "cancelled"] }).notNull().default("active"),
  startedAt: integer("started_at", { mode: "timestamp" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
}, (t) => [
  uniqueIndex("host_subscriptions_user_idx").on(t.userId),
  index("host_subscriptions_expiry_idx").on(t.status, t.expiresAt),
]);

export const subscriptionPayments = sqliteTable("subscription_payments", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  plan: text("plan", { enum: ["standard", "agency", "enterprise"] }).notNull(),
  amount: integer("amount").notNull(),
  transactionCode: text("transaction_code").notNull(),
  proofKey: text("proof_key").notNull(),
  proofContentType: text("proof_content_type").notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  submittedAt: integer("submitted_at", { mode: "timestamp" }).notNull(),
  reviewedAt: integer("reviewed_at", { mode: "timestamp" }),
  reviewedBy: text("reviewed_by").references(() => users.id),
}, (t) => [
  uniqueIndex("subscription_payments_transaction_idx").on(t.transactionCode),
  index("subscription_payments_status_idx").on(t.status, t.submittedAt),
  index("subscription_payments_user_idx").on(t.userId, t.submittedAt),
]);
