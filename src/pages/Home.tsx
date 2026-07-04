import { motion } from "framer-motion";
import { ArrowRight, Building2, Home as HomeIcon, KeyRound, ShieldCheck, Sparkles, TentTree } from "lucide-react";
import { Link } from "react-router-dom";
import { PropertyCard } from "../components/PropertyCard";
import { SearchBox } from "../components/SearchBox";
import { CardSkeleton, ErrorState } from "../components/States";
import { Button } from "../components/ui";
import { useHomeSections } from "../hooks/useProperties";
import type { PropertySummary } from "../types";
import { Seo } from "../components/Seo";

const categories = [
  ["apartment", Building2, "City living, made simple"],
  ["bedsitter", KeyRound, "Smart and affordable"],
  ["maisonette", HomeIcon, "More room to grow"],
  ["airbnb", TentTree, "Stay for a little while"],
] as const;

function ListingSection({ eyebrow, title, properties, tone = false }: { eyebrow: string; title: string; properties: PropertySummary[]; tone?: boolean }) {
  if (!properties.length) return null;
  return <section className={tone ? "bg-[#edf1e8] py-20 dark:bg-white/[.03]" : "py-20"}>
    <div className="mx-auto max-w-7xl px-5 lg:px-8">
      <div className="mb-8 flex items-end justify-between"><div><p className="eyebrow">{eyebrow}</p><h2 className="section-title">{title}</h2></div><Button asChild variant="outline"><Link to="/explore">Browse all <ArrowRight size={16}/></Link></Button></div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{properties.map(property => <PropertyCard key={property.id} property={property}/>)}</div>
    </div>
  </section>;
}

export function Home() {
  const sections = useHomeSections();
  const hero = sections.data?.newest[0];
  return <main><Seo/>
    <section className="relative overflow-hidden bg-sand dark:bg-[#10271e]">
      <div className="pointer-events-none absolute -right-20 -top-40 z-0 h-[32rem] w-[32rem] rounded-full bg-[#dfe9d7] blur-3xl dark:bg-leaf/10"/>
      <div className="relative z-10 mx-auto grid min-h-[670px] max-w-7xl items-center gap-10 px-5 py-16 lg:grid-cols-[1.05fr_.95fr] lg:px-8">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 text-xs font-bold uppercase tracking-widest text-forest dark:bg-white/10 dark:text-white"><Sparkles size={15} className="text-coral"/>A better way to find home</div>
          <h1 className="max-w-3xl font-display text-5xl leading-[.98] tracking-tight sm:text-6xl lg:text-7xl">Your next chapter starts with the right <em className="font-normal text-coral">place.</em></h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-ink/65 dark:text-white/65 sm:text-lg">Verified rentals and memorable stays, from the heart of Nairobi to the Kenyan coast.</p>
          <div className="mt-9 max-w-2xl"><SearchBox/></div>
          <div className="mt-6 flex flex-wrap gap-6 text-xs font-bold text-ink/55 dark:text-white/50"><span>Homes across Kenya</span><span>Long stays & Airbnb</span><span className="flex items-center gap-1"><ShieldCheck size={15} className="text-leaf"/>Human-verified listings</span></div>
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: .15 }} className="relative hidden h-[540px] lg:block">
          {hero?.image ? <img src={hero.image} alt={hero.title} className="h-full w-full rounded-[2.5rem] object-cover shadow-lift"/> : <div className="h-full animate-pulse rounded-[2.5rem] bg-ink/10"/>}
          {hero && <div className="absolute -bottom-4 -left-8 rounded-2xl bg-white p-4 shadow-lift dark:bg-[#20332b]"><p className="text-xs font-bold uppercase tracking-widest text-leaf">Area rating</p><p className="mt-1 text-xl font-extrabold">{hero.estate} · {hero.rating || "New"}</p><p className="text-xs text-ink/50 dark:text-white/50">{hero.reviewCount ? `${hero.reviewCount} neighbourhood reviews` : "Be the first to review the area"}</p></div>}
        </motion.div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
      <div className="mb-8 flex items-end justify-between"><div><p className="eyebrow">Explore your way</p><h2 className="section-title">A place for every season</h2></div><Link className="hidden items-center gap-1 text-sm font-bold text-coral sm:flex" to="/explore">View all <ArrowRight size={16}/></Link></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{categories.map(([name, Icon, copy]) => <Link to={`/explore?propertyType=${name}`} key={name} className="group rounded-3xl border border-ink/10 p-6 transition hover:border-leaf hover:bg-leaf hover:text-white dark:border-white/10"><Icon size={26}/><h3 className="mt-8 text-lg font-extrabold">{name === "airbnb" ? "Airbnb" : name[0].toUpperCase() + name.slice(1)}</h3><p className="mt-1 text-sm opacity-60">{copy}</p></Link>)}</div>
    </section>

    {sections.isLoading && <div className="mx-auto max-w-7xl px-5 pb-20"><CardSkeleton/></div>}
    {sections.isError && <div className="mx-auto max-w-7xl px-5 pb-20"><ErrorState message={sections.error.message} retry={() => sections.refetch()}/></div>}
    {sections.data && <>
      <ListingSection eyebrow="Newest listings" title="Fresh homes, just listed" properties={sections.data.newest} tone/>
      <ListingSection eyebrow="Trending properties" title="Places people keep looking at" properties={sections.data.trending}/>
      <ListingSection eyebrow="Verified listings" title="Checked for greater peace of mind" properties={sections.data.verified} tone/>
      <ListingSection eyebrow="Affordable homes" title="More home for your budget" properties={sections.data.affordable}/>
      <ListingSection eyebrow="Airbnb picks" title="A little escape, close to home" properties={sections.data.airbnb} tone/>
      <ListingSection eyebrow="Recently added" title="One more look before you go" properties={sections.data.recent}/>
    </>}

    <section className="mx-auto grid max-w-7xl gap-8 px-5 py-20 lg:grid-cols-2 lg:px-8">
      <div className="overflow-hidden rounded-[2rem] bg-forest p-9 text-white sm:p-12"><p className="eyebrow !text-[#a7d7bd]">For people looking</p><h2 className="font-display text-4xl">Know the neighbourhood before you move.</h2><p className="mt-4 max-w-md text-white/65">Real area reviews on water, security, noise, roads and internet—written by people who actually live there.</p><Button asChild className="mt-8 bg-white text-forest hover:bg-sand"><Link to="/explore">Find your place</Link></Button></div>
      <div className="overflow-hidden rounded-[2rem] bg-[#f7cdbf] p-9 text-ink sm:p-12"><p className="eyebrow">For hosts</p><h2 className="font-display text-4xl">Good homes deserve great tenants.</h2><p className="mt-4 max-w-md text-ink/65">Create a beautiful listing, manage inquiries, and build trust with verification.</p><Button asChild className="mt-8"><Link to="/register?role=host">Become a host</Link></Button></div>
    </section>
  </main>;
}
