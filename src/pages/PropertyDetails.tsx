import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bath, BedDouble, Check, ChevronLeft, Clock3, Flag, Heart, MapPin, MessageCircle, Share2, ShieldCheck, Star, UsersRound } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { formatPrice, PropertyCard, titleCase } from "../components/PropertyCard";
import { CardSkeleton, ErrorState } from "../components/States";
import { Button, Dialog, Input, Select, Textarea } from "../components/ui";
import { useProperties, useProperty } from "../hooks/useProperties";
import { api } from "../lib/api";
import { useAuth } from "../providers/AuthProvider";
import { useToast } from "../providers/ToastProvider";
import { Seo } from "../components/Seo";

const inquirySchema = z.object({ message: z.string().min(10, "Tell the host a little more").max(1500), phone: z.string().min(7).optional().or(z.literal("")) });
const reportSchema = z.object({ reason: z.enum(["fake", "unavailable", "wrong_details", "unsafe", "other"]), details: z.string().max(1000).optional() });
const reviewSchema = z.object({
  water: z.number().min(1).max(5), electricity: z.number().min(1).max(5),
  security: z.number().min(1).max(5), noise: z.number().min(1).max(5),
  roads: z.number().min(1).max(5), internet: z.number().min(1).max(5),
  overall: z.number().min(1).max(5), comment: z.string().max(1000).optional(),
});

export function PropertyDetails() {
  const { id } = useParams();
  const property = useProperty(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"inquiry" | "report" | "review" | null>(null);
  const nearby = useProperties({ town: property.data?.town, limit: 4 });
  const inquiryForm = useForm<z.infer<typeof inquirySchema>>({ resolver: zodResolver(inquirySchema), defaultValues: { message: "Hi, I’m interested in this property. Is it still available?", phone: "" } });
  const reportForm = useForm<z.infer<typeof reportSchema>>({ resolver: zodResolver(reportSchema), defaultValues: { reason: "fake", details: "" } });
  const reviewForm = useForm<z.infer<typeof reviewSchema>>({ resolver: zodResolver(reviewSchema), defaultValues: { water: 5, electricity: 5, security: 5, noise: 5, roads: 5, internet: 5, overall: 5, comment: "" } });
  const openAuthenticated = (value: typeof dialog) => user ? setDialog(value) : navigate("/login", { state: { from: `/property/${id}` } });
  const action = useMutation({
    mutationFn: async ({ kind, data }: { kind: "inquiry" | "report" | "review"; data: unknown }) => {
      const path = kind === "inquiry" ? "inquiries" : kind === "report" ? "reports" : "reviews";
      return api(`/properties/${id}/${path}`, { method: "POST", body: JSON.stringify(data) });
    },
    onSuccess: async (_, variables) => {
      setDialog(null);
      toast(variables.kind === "inquiry" ? "Your message was sent to the host" : variables.kind === "report" ? "Report received. Thank you for helping keep Keja safe." : "Your area review is now live");
      if (variables.kind === "review") await queryClient.invalidateQueries({ queryKey: ["property", id] });
    },
    onError: (error: Error) => toast(error.message, "error"),
  });
  const save = useMutation({
    mutationFn: () => api(`/favourites/${id}`, { method: "POST" }),
    onSuccess: () => toast("Home saved"),
    onError: (error: Error) => toast(error.message, "error"),
  });
  if (property.isLoading) return <main className="mx-auto max-w-7xl px-5 py-10"><CardSkeleton count={2}/></main>;
  if (property.isError || !property.data) return <main className="mx-auto max-w-7xl px-5 py-10"><ErrorState message={property.error?.message || "Property not found"} retry={() => property.refetch()}/></main>;
  const p = property.data;
  const images = p.images.length ? p.images : p.image ? [{ id: "cover", url: p.image }] : [];
  const ratingLabels = [["Water", "water"], ["Electricity", "electricity"], ["Security", "security"], ["Noise", "noise"], ["Roads", "roads"], ["Internet", "internet"]] as const;
  const averages = Object.fromEntries(ratingLabels.map(([, key]) => [key, p.reviews.length ? (p.reviews.reduce((sum, review) => sum + review[key], 0) / p.reviews.length).toFixed(1) : "—"]));
  return <main className="mx-auto max-w-7xl px-5 py-8 lg:px-8"><Seo title={`${p.title} in ${p.estate}, ${p.town} | Keja`} description={`${p.description.slice(0, 150)}${p.description.length > 150 ? "…" : ""}`} path={`/property/${p.id}`} image={p.image} type="article"/>
    <Link to="/explore" className="flex items-center gap-1 text-sm font-bold text-ink/60 dark:text-white/60"><ChevronLeft size={17}/>Back to homes</Link>
    <div className="mt-6 grid h-[440px] grid-cols-4 grid-rows-2 gap-3 overflow-hidden rounded-[2rem] bg-ink/5">
      {images.slice(0, 5).map((image, index) => <img key={image.id} src={image.url} alt={`${p.title} view ${index + 1}`} className={`h-full w-full object-cover ${index === 0 ? "col-span-4 row-span-2 sm:col-span-2" : "hidden sm:block"}`}/>)}
    </div>
    <div className="grid gap-12 py-10 lg:grid-cols-[1fr_380px]">
      <div>
        <div className="flex flex-wrap items-center gap-3"><span className="rounded-full bg-forest/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-forest dark:text-[#7bc49e]">{titleCase(p.propertyType)} · {titleCase(p.listingType)}</span><span className="text-xs font-bold text-ink/50 dark:text-white/50">Listing reviewed</span>{p.hostIdentityVerified && <span className="flex items-center gap-1 text-xs font-bold text-leaf"><ShieldCheck size={16}/>Host identity verified</span>}</div>
        <h1 className="mt-4 font-display text-4xl sm:text-5xl">{p.title}</h1>
        <p className="mt-3 flex items-center gap-2 text-ink/60 dark:text-white/60"><MapPin size={17}/>{p.estate}, {p.town}, {p.county}</p>
        <div className="mt-7 flex flex-wrap gap-7 border-y border-ink/10 py-5 text-sm font-bold"><span className="flex items-center gap-2"><BedDouble/> {p.bedrooms} bedrooms</span><span className="flex items-center gap-2"><Bath/> {p.bathrooms} bathrooms</span>{p.squareFeet && <span>{p.squareFeet.toLocaleString()} ft²</span>}{p.listingType === "airbnb" && p.maxGuests && <span className="flex items-center gap-2"><UsersRound/>Up to {p.maxGuests} guests</span>}</div>
        <h2 className="mt-8 text-xl font-extrabold">About this home</h2><p className="mt-3 max-w-2xl whitespace-pre-line leading-7 text-ink/65 dark:text-white/65">{p.description}</p>
        {p.listingType === "airbnb" && <div className="mt-8 rounded-3xl bg-sand p-6 dark:bg-white/5"><h2 className="text-xl font-extrabold">Stay details</h2><div className="mt-4 grid gap-3 text-sm sm:grid-cols-2"><p><strong>Check-in:</strong> {p.checkInTime || "Ask host"}</p><p><strong>Check-out:</strong> {p.checkOutTime || "Ask host"}</p><p><strong>Minimum stay:</strong> {p.minimumNights || 1} night(s)</p><p><strong>Cleaning fee:</strong> {formatPrice(p.cleaningFee || 0)}</p></div>{p.houseRules && <p className="mt-4 text-sm"><strong>House rules:</strong> {p.houseRules}</p>}</div>}
        <h2 className="mt-8 text-xl font-extrabold">What this place offers</h2><div className="mt-4 grid grid-cols-2 gap-3">{p.amenities.map(amenity => <p key={amenity.id} className="flex items-center gap-2 text-sm"><Check className="text-leaf" size={17}/>{amenity.name}</p>)}</div>
        <div className="mt-10 rounded-3xl bg-sand p-7 dark:bg-white/5"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Star className="fill-coral text-coral"/><strong className="text-2xl">{p.rating || "New"}</strong><span className="text-sm text-ink/50">{p.reviewCount ? `from ${p.reviewCount} area reviews` : "No area reviews yet"}</span></div><Button variant="outline" onClick={() => openAuthenticated("review")}>Review this area</Button></div><div className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">{ratingLabels.map(([label, key]) => <p key={key}>{label} <strong className="float-right">{averages[key]}</strong></p>)}</div>
          {p.reviews.length > 0 && <div className="mt-6 space-y-4 border-t border-ink/10 pt-5">{p.reviews.slice(0, 3).map(review => <blockquote key={review.id} className="text-sm leading-6"><p>“{review.comment || "Rated this neighbourhood."}”</p><footer className="mt-1 text-xs font-bold text-ink/45">— {review.userName}</footer></blockquote>)}</div>}
        </div>
        <button onClick={() => openAuthenticated("report")} className="mt-8 flex items-center gap-2 text-sm text-ink/50 underline"><Flag size={15}/>Report this listing</button>
      </div>
      <aside className="h-fit rounded-3xl border border-ink/10 bg-white p-7 shadow-lift dark:bg-white/5 lg:sticky lg:top-28">
        <p><strong className="text-2xl">{formatPrice(p.price)}</strong><span className="text-sm text-ink/50"> /{p.listingType === "airbnb" ? "night" : "month"}</span></p>
        {p.previousPrice && p.previousPrice !== p.price && <p className="mt-1 text-xs text-ink/40 line-through">{formatPrice(p.previousPrice)}</p>}
        <p className="mt-2 text-sm text-leaf">Available now</p>
        <div className="mt-5 rounded-2xl bg-sand p-4 dark:bg-white/5"><p className="text-xs text-ink/45">Hosted by</p><p className="mt-1 flex items-center gap-2 font-extrabold">{p.host?.name || "Host"}{p.hostIdentityVerified && <ShieldCheck size={17} className="text-leaf" aria-label="Identity verified"/>}</p>{p.hostIdentityVerified && <p className="mt-1 text-xs font-semibold text-leaf">Identity verified</p>}</div>
        <Button className="mt-4 w-full" onClick={() => openAuthenticated("inquiry")}><MessageCircle size={17}/>Contact {p.host?.name || "host"}</Button>
        <Button className="mt-3 w-full" variant="outline" onClick={() => user ? save.mutate() : navigate("/login", { state: { from: `/property/${id}` } })}><Heart size={17}/>Save home</Button>
        <Button className="mt-2 w-full" variant="ghost" onClick={async () => { await navigator.share?.({ title: p.title, url: window.location.href }).catch(() => undefined) || navigator.clipboard.writeText(window.location.href); toast("Listing link copied"); }}><Share2 size={17}/>Share listing</Button>
        <div className="mt-5 border-t border-ink/10 pt-5 text-xs text-ink/45"><p className="flex items-center gap-2"><Clock3 size={14}/>Posted {new Date(p.createdAt).toLocaleDateString("en-KE", { dateStyle: "medium" })}</p><p className="mt-2">{p.views.toLocaleString()} views · {p.favouriteCount} saves</p></div>
        <p className="mt-5 text-center text-xs text-ink/45">Never send money before viewing a long-term rental.</p>
      </aside>
    </div>
    {nearby.data?.data.some(item => item.id !== p.id) && <section className="border-t border-ink/10 py-14"><p className="eyebrow">Nearby properties</p><h2 className="section-title">More around {p.town}</h2><div className="mt-7 grid gap-6 md:grid-cols-3">{nearby.data.data.filter(item => item.id !== p.id).slice(0, 3).map(item => <PropertyCard property={item} key={item.id}/>)}</div></section>}

    <Dialog open={dialog === "inquiry"} onOpenChange={open => !open && setDialog(null)} title="Contact the host" description={`Ask ${p.host?.name || "the host"} about availability, viewing times, or anything else.`}><form onSubmit={inquiryForm.handleSubmit(data => action.mutate({ kind: "inquiry", data: { ...data, phone: data.phone || undefined } }))}><label className="text-sm font-bold">Your message<Textarea className="mt-2" {...inquiryForm.register("message")}/></label><label className="mt-4 block text-sm font-bold">Phone number <span className="font-normal text-ink/40">(optional)</span><Input className="mt-2" {...inquiryForm.register("phone")}/></label><Button disabled={action.isPending} className="mt-5 w-full">Send inquiry</Button></form></Dialog>
    <Dialog open={dialog === "report"} onOpenChange={open => !open && setDialog(null)} title="Report this listing" description="Reports are private and reviewed by Keja’s trust team."><form onSubmit={reportForm.handleSubmit(data => action.mutate({ kind: "report", data }))}><label className="text-sm font-bold">What seems wrong?<Select className="mt-2" {...reportForm.register("reason")}><option value="fake">I think it is fake</option><option value="unavailable">It is no longer available</option><option value="wrong_details">Details are misleading</option><option value="unsafe">Safety concern</option><option value="other">Something else</option></Select></label><label className="mt-4 block text-sm font-bold">More details<Textarea className="mt-2" {...reportForm.register("details")}/></label><Button disabled={action.isPending} className="mt-5 w-full">Submit report</Button></form></Dialog>
    <Dialog open={dialog === "review"} onOpenChange={open => !open && setDialog(null)} title={`Review ${p.estate}`} description="Review the area—not the landlord or this specific home."><form onSubmit={reviewForm.handleSubmit(data => action.mutate({ kind: "review", data }))}><div className="grid grid-cols-2 gap-4">{[...ratingLabels, ["Overall", "overall"] as const].map(([label, key]) => <label key={key} className="text-sm font-bold">{label}<Select className="mt-2" {...reviewForm.register(key, { valueAsNumber: true })}>{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} / 5</option>)}</Select></label>)}</div><label className="mt-4 block text-sm font-bold">Comment <span className="font-normal text-ink/40">(optional)</span><Textarea className="mt-2" {...reviewForm.register("comment")}/></label><Button disabled={action.isPending} className="mt-5 w-full">Publish area review</Button></form></Dialog>
  </main>;
}
