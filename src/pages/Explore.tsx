import { useMutation } from "@tanstack/react-query";
import { BookmarkPlus, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PropertyCard } from "../components/PropertyCard";
import { CardSkeleton, EmptyState, ErrorState } from "../components/States";
import { Button, Input, Select } from "../components/ui";
import { categoryLabel, counties, propertyCategories } from "../data/constants";
import { useAmenities, useProperties, type PropertyFilters } from "../hooks/useProperties";
import { api } from "../lib/api";
import { useAuth } from "../providers/AuthProvider";
import { useToast } from "../providers/ToastProvider";
import { Seo } from "../components/Seo";

function Filters({ params, setFilter, selectedAmenities }: {
  params: URLSearchParams;
  setFilter: (key: string, value: string) => void;
  selectedAmenities: string[];
}) {
  const amenities = useAmenities();
  return <div className="space-y-5">
    <label className="block text-sm font-bold">Listing type<Select className="mt-2" value={params.get("listingType") || ""} onChange={e => setFilter("listingType", e.target.value)}><option value="">Rent & Airbnb</option><option value="rent">Long-term rent</option><option value="airbnb">Airbnb / short stay</option></Select></label>
    <label className="block text-sm font-bold">County<Select className="mt-2" value={params.get("county") || ""} onChange={e => setFilter("county", e.target.value)}><option value="">All counties</option>{counties.map(county => <option key={county}>{county}</option>)}</Select></label>
    <div className="grid grid-cols-2 gap-3"><label className="text-sm font-bold">Town<Input className="mt-2" value={params.get("town") || ""} onChange={e => setFilter("town", e.target.value)} placeholder="e.g. Nakuru"/></label><label className="text-sm font-bold">Estate<Input className="mt-2" value={params.get("estate") || ""} onChange={e => setFilter("estate", e.target.value)} placeholder="e.g. Milimani"/></label></div>
    <label className="block text-sm font-bold">Property type<Select className="mt-2" value={params.get("propertyType") || ""} onChange={e => setFilter("propertyType", e.target.value)}><option value="">Every property type</option>{propertyCategories.map(type => <option value={type} key={type}>{categoryLabel(type)}</option>)}</Select></label>
    <div><p className="text-sm font-bold">Monthly / nightly price</p><div className="mt-2 grid grid-cols-2 gap-3"><Input inputMode="numeric" value={params.get("minPrice") || ""} onChange={e => setFilter("minPrice", e.target.value)} placeholder="Minimum"/><Input inputMode="numeric" value={params.get("maxPrice") || ""} onChange={e => setFilter("maxPrice", e.target.value)} placeholder="Maximum"/></div></div>
    <div className="grid grid-cols-2 gap-3"><label className="text-sm font-bold">Bedrooms<Select className="mt-2" value={params.get("bedrooms") || ""} onChange={e => setFilter("bedrooms", e.target.value)}><option value="">Any</option>{[1,2,3,4,5].map(value => <option key={value} value={value}>{value}+</option>)}</Select></label><label className="text-sm font-bold">Bathrooms<Select className="mt-2" value={params.get("bathrooms") || ""} onChange={e => setFilter("bathrooms", e.target.value)}><option value="">Any</option>{[1,2,3,4].map(value => <option key={value} value={value}>{value}+</option>)}</Select></label></div>
    <div><p className="text-sm font-bold">Amenities</p><div className="mt-3 grid grid-cols-2 gap-2">{amenities.data?.map(item => <label key={item.id} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={selectedAmenities.includes(item.id)} onChange={() => setFilter("amenities", selectedAmenities.includes(item.id) ? selectedAmenities.filter(id => id !== item.id).join(",") : [...selectedAmenities, item.id].join(","))} className="accent-leaf"/>{item.name}</label>)}</div></div>
  </div>;
}

export function Explore() {
  const [params, setParams] = useSearchParams();
  const [mobileFilters, setMobileFilters] = useState(false);
  const [search, setSearch] = useState(params.get("q") || "");
  const { user } = useAuth();
  const toast = useToast();
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const next = new URLSearchParams(params);
      search ? next.set("q", search) : next.delete("q");
      next.delete("page");
      setParams(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]); // URL state is intentionally updated after a short search debounce.
  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  };
  const filters = useMemo<PropertyFilters>(() => ({
    q: params.get("q") || undefined, county: params.get("county") || undefined,
    town: params.get("town") || undefined, estate: params.get("estate") || undefined,
    propertyType: params.get("propertyType") || undefined, listingType: params.get("listingType") || undefined,
    minPrice: params.get("minPrice") || undefined, maxPrice: params.get("maxPrice") || undefined,
    bedrooms: params.get("bedrooms") || undefined, bathrooms: params.get("bathrooms") || undefined,
    amenities: params.get("amenities") || undefined, sort: params.get("sort") || "newest",
    page: Number(params.get("page") || 1), limit: 12,
  }), [params]);
  const properties = useProperties(filters);
  const selectedAmenities = (params.get("amenities") || "").split(",").filter(Boolean);
  const activeCount = [...params.keys()].filter(key => !["q", "sort", "page"].includes(key)).length;
  const saveSearch = useMutation({
    mutationFn: () => api("/saved-searches", { method: "POST", body: JSON.stringify({ name: search || `${params.get("propertyType") || "Homes"} in ${params.get("county") || "Kenya"}`, filters: Object.fromEntries(params) }) }),
    onSuccess: () => toast("Search saved. We’ll notify you about new matches."),
    onError: (error: Error) => toast(error.message, "error"),
  });
  return <main className="mx-auto max-w-7xl px-5 py-12 lg:px-8"><Seo title="Browse Rentals & Short Stays in Kenya | Keja" description="Search verified apartments, bedsitters, houses and short stays across Kenya by location, price, amenities and property type." path="/explore"/>
    <p className="eyebrow">Explore Kenya</p><h1 className="font-display text-5xl">Find a place that fits.</h1>
    <div className="mt-8 flex gap-3 rounded-2xl border border-ink/10 bg-white p-3 dark:bg-white/5">
      <label className="relative flex-1"><Search className="absolute left-4 top-3.5 text-ink/40" size={19}/><Input value={search} onChange={e => setSearch(e.target.value)} className="border-0 pl-11" placeholder="Search town, estate, county or property"/></label>
      <Button variant="outline" className="lg:hidden" onClick={() => setMobileFilters(true)}><SlidersHorizontal size={18}/>Filters {activeCount ? `(${activeCount})` : ""}</Button>
      {user && <Button variant="outline" className="hidden sm:flex" onClick={() => saveSearch.mutate()}><BookmarkPlus size={17}/>Save search</Button>}
    </div>
    <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
      <aside className="hidden h-fit rounded-3xl border border-ink/10 bg-white p-6 dark:bg-white/5 lg:block"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-extrabold">Filters</h2>{activeCount > 0 && <button className="text-xs font-bold text-coral" onClick={() => { setParams(search ? { q: search } : {}); }}>Clear all</button>}</div><Filters params={params} setFilter={setFilter} selectedAmenities={selectedAmenities}/></aside>
      <section>
        <div className="flex items-center justify-between"><p className="text-sm text-ink/55 dark:text-white/55"><strong className="text-ink dark:text-white">{properties.data?.meta.total ?? 0}</strong> places found</p><Select className="w-auto" value={params.get("sort") || "newest"} onChange={e => setFilter("sort", e.target.value)}><option value="newest">Newest first</option><option value="trending">Most viewed</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></Select></div>
        {properties.isLoading && <div className="mt-6"><CardSkeleton count={6}/></div>}
        {properties.isError && <div className="mt-6"><ErrorState message={properties.error.message} retry={() => properties.refetch()}/></div>}
        {properties.data && (properties.data.data.length ? <>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{properties.data.data.map(property => <PropertyCard key={property.id} property={property}/>)}</div>
          {properties.data.meta.pages > 1 && <div className="mt-10 flex items-center justify-center gap-3"><Button variant="outline" disabled={filters.page === 1} onClick={() => setFilter("page", String((filters.page || 1) - 1))}>Previous</Button><span className="text-sm">Page {filters.page} of {properties.data.meta.pages}</span><Button variant="outline" disabled={!properties.data.meta.hasMore} onClick={() => setFilter("page", String((filters.page || 1) + 1))}>Next</Button></div>}
        </> : <div className="mt-6"><EmptyState title="No homes found" message="Try a nearby town, increase your budget, or remove one of the filters."/></div>)}
      </section>
    </div>
    {mobileFilters && <div className="fixed inset-0 z-[90] overflow-y-auto bg-cream p-5 dark:bg-ink lg:hidden"><div className="mb-6 flex items-center justify-between"><h2 className="font-display text-3xl">Filter homes</h2><button onClick={() => setMobileFilters(false)}><X/></button></div><Filters params={params} setFilter={setFilter} selectedAmenities={selectedAmenities}/><Button className="mt-8 w-full" onClick={() => setMobileFilters(false)}>Show {properties.data?.meta.total ?? 0} homes</Button></div>}
  </main>;
}
