import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, CreditCard, Edit3, Eye, Heart, Home, Mail, MessageCircle, MessageSquare, Pause, Phone, Plus, RotateCcw, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatPrice, titleCase } from "../components/PropertyCard";
import { EmptyState, ErrorState } from "../components/States";
import { Button, Textarea } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../providers/AuthProvider";
import { useToast } from "../providers/ToastProvider";
import type { Inquiry, PropertySummary } from "../types";

export function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [replies, setReplies] = useState<Record<string, string>>({});
  const listings = useQuery({ queryKey: ["host", "listings"], queryFn: () => api<PropertySummary[]>("/properties/host/mine") });
  const inquiries = useQuery({ queryKey: ["host", "inquiries"], queryFn: () => api<Inquiry[]>("/host/inquiries") });
  const mutateListing = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "pause" | "rented" | "pending" | "delete" }) =>
      action === "delete" ? api(`/properties/${id}`, { method: "DELETE" }) : api(`/properties/${id}`, { method: "PATCH", body: JSON.stringify({ status: action === "pause" ? "paused" : action }) }),
    onSuccess: async () => { toast("Listing updated"); await queryClient.invalidateQueries({ queryKey: ["host"] }); },
    onError: (error: Error) => toast(error.message, "error"),
  });
  const updateInquiry = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "read" | "closed" }) => api(`/host/inquiries/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["host", "inquiries"] }),
  });
  const replyToInquiry = useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      api(`/host/inquiries/${id}/reply`, { method: "POST", body: JSON.stringify({ message }) }),
    onSuccess: async (_, variables) => {
      setReplies(current => ({ ...current, [variables.id]: "" }));
      toast("Reply sent to the tenant");
      await queryClient.invalidateQueries({ queryKey: ["host", "inquiries"] });
    },
    onError: (error: Error) => toast(error.message, "error"),
  });
  const stats = {
    active: listings.data?.filter(item => item.status === "verified").length ?? 0,
    views: listings.data?.reduce((sum, item) => sum + item.views, 0) ?? 0,
    favourites: listings.data?.reduce((sum, item) => sum + item.favouriteCount, 0) ?? 0,
    inquiries: inquiries.data?.filter(item => item.status === "new").length ?? 0,
  };
  return <main className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
    <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="eyebrow">Host dashboard</p><h1 className="font-display text-5xl">Good to see you, {user?.name.split(" ")[0]}.</h1><p className="mt-2 text-ink/55 dark:text-white/55">Manage your homes and respond to prospective tenants.</p></div><Button asChild><Link to="/dashboard/listings/new"><Plus size={18}/>Add listing</Link></Button></div>
    <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[
      ["Active listings", stats.active, Home], ["Total views", stats.views, Eye], ["Favourites", stats.favourites, Heart], ["New inquiries", stats.inquiries, MessageSquare],
    ].map(([label, value, Icon]) => { const I = Icon as typeof Home; return <div key={String(label)} className="rounded-3xl border border-ink/10 bg-white p-6 dark:bg-white/5"><I className="text-coral" size={22}/><p className="mt-6 text-3xl font-extrabold">{Number(value).toLocaleString()}</p><p className="text-sm text-ink/50 dark:text-white/50">{String(label)}</p></div>; })}</div>
    <section className="mt-8 rounded-3xl border border-ink/10 bg-white p-5 dark:bg-white/5 sm:p-7"><div className="flex items-center justify-between"><h2 className="text-xl font-extrabold">Your listings</h2><span className="text-sm text-ink/40">{listings.data?.length || 0} total</span></div>
      {listings.isError ? <div className="mt-5"><ErrorState message={listings.error.message}/></div> : listings.data?.length ? <div className="mt-5 divide-y divide-ink/10">{listings.data.map(property => <div key={property.id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center">
        {property.image ? <img className="h-20 w-full rounded-xl object-cover sm:w-28" src={property.image} alt=""/> : <div className="h-20 w-full rounded-xl bg-ink/5 sm:w-28"/>}
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-bold">{property.title}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${property.status === "verified" ? "bg-leaf/10 text-leaf" : property.status === "reported" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>{titleCase(property.status)}</span></div><p className="mt-1 text-xs text-ink/50">{formatPrice(property.price)} · {property.estate}, {property.town}</p><p className="mt-2 text-xs text-ink/40">{property.views} views · {property.favouriteCount} favourites · {property.inquiryCount} inquiries</p></div>
        <div className="flex flex-wrap gap-2"><Button asChild variant="outline" className="h-9 px-3"><Link to={`/dashboard/listings/${property.id}/edit`}><Edit3 size={15}/>Edit</Link></Button>
          {property.status === "verified" && <><Button variant="outline" className="h-9 px-3" onClick={() => mutateListing.mutate({ id: property.id, action: "pause" })}><Pause size={15}/>Pause</Button><Button variant="outline" className="h-9 px-3" onClick={() => mutateListing.mutate({ id: property.id, action: "rented" })}>Mark rented</Button></>}
          {["paused", "rented", "draft"].includes(property.status) && <Button variant="outline" className="h-9 px-3" onClick={() => mutateListing.mutate({ id: property.id, action: "pending" })}><RotateCcw size={15}/>Submit again</Button>}
          <button aria-label="Delete listing" className="grid h-9 w-9 place-items-center rounded-full text-red-600 hover:bg-red-50" onClick={() => window.confirm("Permanently delete this listing?") && mutateListing.mutate({ id: property.id, action: "delete" })}><Trash2 size={16}/></button>
        </div>
      </div>)}</div> : !listings.isLoading && <div className="mt-5"><EmptyState title="List your first property" message="Create a trusted listing with the details renters care about." action={<Button asChild><Link to="/dashboard/listings/new">Create listing</Link></Button>}/></div>}
    </section>
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
      <section className="rounded-3xl border border-ink/10 bg-white p-6 dark:bg-white/5"><div className="flex items-center justify-between"><h2 className="text-xl font-extrabold">Recent inquiries</h2><span className="text-xs text-ink/40">Private to you</span></div>
        {inquiries.data?.length ? <div className="mt-4 divide-y divide-ink/10">{inquiries.data.slice(0, 8).map(inquiry => <article key={inquiry.id} className="py-5">
          <div className="flex items-start justify-between gap-3"><div><strong>{inquiry.tenantName}</strong><p className="text-xs text-ink/45">{inquiry.propertyTitle} · {new Date(inquiry.createdAt).toLocaleDateString()}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${inquiry.status === "new" ? "bg-coral text-white" : "bg-ink/5"}`}>{inquiry.status}</span></div>
          <p className="mt-3 text-sm leading-6 text-ink/65 dark:text-white/65">{inquiry.message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild variant="outline" className="h-9 px-3"><a href={`mailto:${inquiry.tenantEmail}?subject=${encodeURIComponent(`Your inquiry about ${inquiry.propertyTitle}`)}`}><Mail size={15}/>Email</a></Button>
            {inquiry.phone && <Button asChild variant="outline" className="h-9 px-3"><a href={`tel:${inquiry.phone}`}><Phone size={15}/>Call</a></Button>}
            {inquiry.phone && <Button asChild variant="outline" className="h-9 px-3"><a href={`https://wa.me/${inquiry.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${inquiry.tenantName}, I am replying to your inquiry about ${inquiry.propertyTitle}.`)}`} target="_blank" rel="noreferrer"><MessageCircle size={15}/>WhatsApp</a></Button>}
            {inquiry.status === "new" && <button onClick={() => updateInquiry.mutate({ id: inquiry.id, status: "read" })} className="px-2 text-xs font-bold text-leaf">Mark read</button>}
            <button onClick={() => updateInquiry.mutate({ id: inquiry.id, status: "closed" })} className="px-2 text-xs font-bold text-ink/45">Close</button>
          </div>
          {inquiry.hostReply && <div className="mt-4 rounded-xl bg-leaf/5 p-4 text-sm"><strong className="text-xs uppercase tracking-wider text-leaf">Your latest reply</strong><p className="mt-1 leading-6">{inquiry.hostReply}</p></div>}
          <div className="mt-4">
            <Textarea aria-label={`Reply to ${inquiry.tenantName}`} className="min-h-20" maxLength={1000} placeholder={`Reply to ${inquiry.tenantName}…`} value={replies[inquiry.id] || ""} onChange={event => setReplies(current => ({ ...current, [inquiry.id]: event.target.value }))}/>
            <Button className="mt-2 h-9" disabled={replyToInquiry.isPending || (replies[inquiry.id] || "").trim().length < 2} onClick={() => replyToInquiry.mutate({ id: inquiry.id, message: replies[inquiry.id] || "" })}><Send size={15}/>Send reply</Button>
          </div>
        </article>)}</div> : <p className="py-12 text-center text-sm text-ink/45">No inquiries yet.</p>}
      </section>
      <div className="space-y-5"><aside className="h-fit rounded-3xl bg-forest p-7 text-white"><BarChart3/><h2 className="mt-6 font-display text-3xl">Build renter confidence</h2><p className="mt-3 text-sm leading-6 text-white/65">Submit your contact number, ID and selfie for review to display the Identity Verified badge on your listings.</p><Button asChild className="mt-7 bg-white text-forest hover:bg-sand"><Link to="/dashboard/verification">Verify my identity</Link></Button></aside><aside className="rounded-3xl bg-[#f7cdbf] p-7 text-ink"><CreditCard/><h2 className="mt-5 font-display text-3xl">Need more listings?</h2><p className="mt-3 text-sm leading-6 text-ink/65">Compare plans and increase your active-listing limit as your portfolio grows.</p><Button asChild className="mt-6"><Link to="/dashboard/subscription">View plans</Link></Button></aside></div>
    </div>
  </main>;
}
