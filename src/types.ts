export type UserRole = "tenant" | "host" | "admin";
export type ListingType = "rent" | "airbnb";
export type PropertyStatus = "draft" | "pending" | "verified" | "paused" | "rented" | "reported";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface Amenity {
  id: string;
  name: string;
  category: string;
}

export interface PropertyImage {
  id: string;
  propertyId: string;
  objectKey: string;
  alt: string | null;
  position: number;
  url: string;
}

export interface PropertySummary {
  id: string;
  hostId: string;
  title: string;
  description: string;
  price: number;
  previousPrice: number | null;
  listingType: ListingType;
  propertyType: string;
  bedrooms: number;
  bathrooms: number;
  squareFeet: number | null;
  estate: string;
  town: string;
  county: string;
  approximateLocation: string | null;
  status: PropertyStatus;
  maxGuests: number | null;
  cleaningFee: number | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  minimumNights: number | null;
  houseRules: string | null;
  isFeatured: boolean;
  views: number;
  image: string | null;
  rating: number;
  reviewCount: number;
  favouriteCount: number;
  inquiryCount: number;
  hostIdentityVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AreaReview {
  id: string;
  water: number;
  electricity: number;
  security: number;
  noise: number;
  roads: number;
  internet: number;
  overall: number;
  comment: string | null;
  createdAt: string;
  userName: string;
}

export interface PropertyDetail extends PropertySummary {
  images: PropertyImage[];
  amenities: Amenity[];
  reviews: AreaReview[];
  host: { id: string; name: string; phone: string | null; identityVerified: boolean } | null;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; pages: number; hasMore: boolean };
}

export interface Inquiry {
  id: string;
  propertyId: string;
  propertyTitle: string;
  tenantName: string;
  tenantEmail: string;
  message: string;
  phone: string | null;
  hostReply: string | null;
  repliedAt: string | null;
  status: "new" | "read" | "closed";
  createdAt: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface Report {
  id: string;
  reason: string;
  details: string | null;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  propertyId: string;
  propertyTitle: string;
  reporterName: string;
  reporterEmail: string;
}

export type SubscriptionPlan = "starter" | "standard" | "agency" | "enterprise";
export type PaymentStatus = "pending" | "approved" | "rejected";

export interface SubscriptionPayment {
  id: string;
  plan: Exclude<SubscriptionPlan, "starter">;
  amount: number;
  transactionCode: string;
  status: PaymentStatus;
  rejectionReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface SubscriptionOverview {
  plan: SubscriptionPlan;
  activeListings: number;
  listingLimit: number | null;
  expiresAt: string | null;
  subscriptionStatus: "active" | "cancelled";
  isAdminExempt: boolean;
  latestPayment: SubscriptionPayment | null;
  plans: Record<SubscriptionPlan, { name: string; price: number; listingLimit: number | null }>;
  paymentNumber: string;
}
