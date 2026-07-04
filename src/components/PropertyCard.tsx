import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Heart, ImageOff, MapPin, ShieldCheck, Star } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../providers/AuthProvider";
import { useToast } from "../providers/ToastProvider";
import type { PropertySummary } from "../types";

export const formatPrice = (price: number) => `KSh ${price.toLocaleString("en-KE")}`;
export const titleCase = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());

export function PropertyCard({ property, compact = false, saved = false }: { property: PropertySummary; compact?: boolean; saved?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const favourite = useMutation({
    mutationFn: () => api<void>(`/favourites/${property.id}`, { method: saved ? "DELETE" : "POST" }),
    onSuccess: async () => {
      toast(saved ? "Removed from saved homes" : "Home saved");
      await queryClient.invalidateQueries({ queryKey: ["favourites"] });
    },
    onError: (error: Error) => toast(error.message, "error"),
  });
  const period = property.listingType === "airbnb" ? "night" : "month";
  return <motion.article whileHover={{ y: -5 }} transition={{ duration: .2 }} className="group overflow-hidden rounded-[1.4rem] bg-white shadow-lift dark:bg-white/5">
    <Link to={`/property/${property.id}`} className="relative block overflow-hidden">
      {property.image
        ? <img src={property.image} alt={property.title} loading="lazy" className={`w-full object-cover transition duration-500 group-hover:scale-105 ${compact ? "h-48" : "h-60"}`} />
        : <div className={`grid w-full place-items-center bg-sand text-ink/25 dark:bg-white/5 ${compact ? "h-48" : "h-60"}`}><ImageOff/></div>}
      <button aria-label={saved ? "Remove saved property" : "Save property"} onClick={event => {
        event.preventDefault();
        if (!user) return navigate("/login", { state: { from: `/property/${property.id}` } });
        favourite.mutate();
      }} className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink shadow">
        <Heart size={18} className={saved ? "fill-coral text-coral" : ""}/>
      </button>
      {property.hostIdentityVerified
        ? <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-forest px-3 py-1.5 text-xs font-bold text-white"><ShieldCheck size={14}/>Identity verified</span>
        : property.status === "verified" && <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-ink">Listing reviewed</span>}
    </Link>
    <div className="p-5">
      <div className="mb-2 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-widest text-coral">{titleCase(property.propertyType)}</span><span className="flex items-center gap-1 text-xs font-bold"><Star className="fill-amber-400 text-amber-400" size={14}/>{property.rating || "New"}</span></div>
      <Link to={`/property/${property.id}`}><h3 className="line-clamp-1 text-lg font-extrabold">{property.title}</h3></Link>
      <p className="mt-1 flex items-center gap-1 text-sm text-ink/55 dark:text-white/55"><MapPin size={14}/>{property.estate}, {property.town}</p>
      <div className="mt-4 flex items-end justify-between border-t border-ink/5 pt-4">
        <p><strong className="text-lg">{formatPrice(property.price)}</strong><span className="text-xs text-ink/50"> /{period}</span></p>
        <p className="text-xs font-semibold text-ink/50">{property.bedrooms} bed · {property.bathrooms} bath</p>
      </div>
    </div>
  </motion.article>;
}
