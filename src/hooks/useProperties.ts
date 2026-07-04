import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, apiWithMeta, queryString } from "../lib/api";
import type { Amenity, Paginated, PropertyDetail, PropertySummary } from "../types";

export type PropertyFilters = {
  q?: string; county?: string; town?: string; estate?: string; propertyType?: string;
  listingType?: string; minPrice?: number | string; maxPrice?: number | string;
  bedrooms?: number | string; bathrooms?: number | string; amenities?: string;
  featured?: string; sort?: string; page?: number; limit?: number;
};

export function useProperties(filters: PropertyFilters) {
  return useQuery({
    queryKey: ["properties", filters],
    queryFn: () => apiWithMeta<PropertySummary[], Paginated<PropertySummary>["meta"]>(`/properties${queryString(filters)}`),
    placeholderData: keepPreviousData,
  });
}

export function useProperty(id: string | undefined) {
  return useQuery({
    queryKey: ["property", id],
    queryFn: () => api<PropertyDetail>(`/properties/${id}`),
    enabled: Boolean(id),
  });
}

export function useAmenities() {
  return useQuery({ queryKey: ["amenities"], queryFn: () => api<Amenity[]>("/properties/amenities"), staleTime: 10 * 60_000 });
}

export type HomeSections = {
  newest: PropertySummary[];
  trending: PropertySummary[];
  verified: PropertySummary[];
  affordable: PropertySummary[];
  airbnb: PropertySummary[];
  recent: PropertySummary[];
};

export function useHomeSections() {
  return useQuery({ queryKey: ["properties", "home"], queryFn: () => api<HomeSections>("/properties/home/sections") });
}
