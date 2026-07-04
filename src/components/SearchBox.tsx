import { MapPin, Search, SlidersHorizontal } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "./ui";

export function SearchBox() {
  const navigate = useNavigate();
  return <form onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); navigate(`/explore?q=${encodeURIComponent(String(data.get("q") || ""))}&listingType=${String(data.get("listingType") || "")}`); }} className="grid gap-3 rounded-[1.5rem] bg-white p-3 shadow-lift sm:grid-cols-[1fr_auto_auto] dark:bg-[#20332b]">
    <label className="flex items-center gap-3 px-3"><MapPin className="text-coral" size={21}/><span className="sr-only">Location</span><input name="q" className="h-12 min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" placeholder="Town, estate or county"/></label>
    <label className="flex items-center gap-2 rounded-xl px-3 hover:bg-ink/5"><SlidersHorizontal size={17}/><span className="sr-only">Listing type</span><select name="listingType" className="h-12 bg-transparent text-sm font-bold outline-none"><option value="">All homes</option><option value="rent">Long-term rent</option><option value="airbnb">Short stays</option></select></label>
    <Button type="submit" className="h-12 px-7"><Search size={18}/>Search</Button>
  </form>;
}
