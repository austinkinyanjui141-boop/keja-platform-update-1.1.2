import { z } from "zod";

export const propertyCategories = ["apartment", "bedsitter", "studio", "maisonette", "bungalow", "villa", "airbnb", "hostel", "office", "shop"] as const;

export const credentialsSchema = z.object({
  email: z.email().transform(value => value.trim().toLowerCase()),
  password: z.string().min(8).max(128),
});

const optionalAirbnbFields = {
  maxGuests: z.number().int().min(1).max(50).nullable().optional(),
  cleaningFee: z.number().int().min(0).nullable().optional(),
  checkInTime: z.string().max(10).nullable().optional(),
  checkOutTime: z.string().max(10).nullable().optional(),
  minimumNights: z.number().int().min(1).max(365).nullable().optional(),
  houseRules: z.string().max(2000).nullable().optional(),
};

const propertyBaseSchema = z.object({
  title: z.string().trim().min(8).max(120),
  description: z.string().trim().min(30).max(4000),
  price: z.number().int().positive().max(100_000_000),
  listingType: z.enum(["rent", "airbnb"]),
  propertyType: z.enum(propertyCategories),
  bedrooms: z.number().int().min(0).max(50),
  bathrooms: z.number().int().min(0).max(50),
  squareFeet: z.number().int().positive().nullable().optional(),
  estate: z.string().trim().min(2).max(80),
  town: z.string().trim().min(2).max(80),
  county: z.string().trim().min(2).max(80),
  approximateLocation: z.string().trim().max(180).nullable().optional(),
  amenityIds: z.array(z.string().min(1)).max(40).default([]),
  ...optionalAirbnbFields,
});

export const propertySchema = propertyBaseSchema.superRefine((value, ctx) => {
  if (value.listingType === "airbnb" && !value.maxGuests) {
    ctx.addIssue({ code: "custom", path: ["maxGuests"], message: "Maximum guests is required for Airbnb listings" });
  }
});

export const propertyPatchSchema = propertyBaseSchema.partial().extend({
  status: z.enum(["draft", "pending", "paused", "rented"]).optional(),
});

export const reviewSchema = z.object({
  water: z.number().int().min(1).max(5),
  electricity: z.number().int().min(1).max(5),
  security: z.number().int().min(1).max(5),
  noise: z.number().int().min(1).max(5),
  roads: z.number().int().min(1).max(5),
  internet: z.number().int().min(1).max(5),
  overall: z.number().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

export const reportSchema = z.object({
  reason: z.enum(["fake", "unavailable", "wrong_details", "unsafe", "other"]),
  details: z.string().trim().max(1000).optional(),
});

export const inquirySchema = z.object({
  message: z.string().trim().min(10).max(1500),
  phone: z.string().trim().min(7).max(30).optional(),
});
