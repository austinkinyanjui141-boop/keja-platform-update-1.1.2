import { useQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { PropertyCard } from "../components/PropertyCard";
import { CardSkeleton, EmptyState, ErrorState } from "../components/States";
import { Button } from "../components/ui";
import { api } from "../lib/api";
import type { PropertySummary } from "../types";

export function Favourites() {
  const favourites = useQuery({ queryKey: ["favourites"], queryFn: () => api<PropertySummary[]>("/favourites") });
  return <main className="mx-auto min-h-[65vh] max-w-7xl px-5 py-12 lg:px-8">
    <p className="eyebrow">Your shortlist</p><h1 className="flex items-center gap-3 font-display text-5xl">Saved homes <Heart className="text-coral"/></h1><p className="mt-3 text-ink/50 dark:text-white/50">Keep your favourites close while you decide.</p>
    <div className="mt-9">{favourites.isLoading ? <CardSkeleton/> : favourites.isError ? <ErrorState message={favourites.error.message} retry={() => favourites.refetch()}/> : favourites.data?.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{favourites.data.map(property => <PropertyCard key={property.id} property={property} saved/>)}</div> : <EmptyState title="No saved homes yet" message="Tap the heart on any property to keep it here." action={<Button asChild><Link to="/explore">Explore homes</Link></Button>}/>}</div>
  </main>;
}
