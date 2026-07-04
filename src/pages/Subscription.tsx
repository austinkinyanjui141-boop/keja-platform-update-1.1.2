import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Building2, Check, Clock3, CreditCard, Crown, FileUp, Infinity as InfinityIcon, Loader2, Rocket, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState } from "../components/States";
import { Button, Input } from "../components/ui";
import { api } from "../lib/api";
import { useToast } from "../providers/ToastProvider";
import type { SubscriptionOverview, SubscriptionPlan } from "../types";

const paidPlans = ["standard", "agency", "enterprise"] as const;
const planPresentation = {
  starter: {
    Icon: ShieldCheck,
    tier: "Bronze",
    eyebrow: "Start simple",
    description: "Everything you need to publish your first homes.",
    card: "border-[#d09662] bg-gradient-to-br from-[#3f2415] via-[#965a2f] to-[#d89a61] text-white shadow-[0_28px_70px_-30px_rgba(112,60,28,.8)]",
    glow: "bg-[#ffc48c]",
    icon: "bg-[#f5d1ad] text-[#603618]",
  },
  standard: {
    Icon: Rocket,
    tier: "Silver",
    eyebrow: "Build momentum",
    description: "More room for a growing rental portfolio.",
    card: "border-[#aeb8c3] bg-gradient-to-br from-[#252c35] via-[#677483] to-[#c8d0d7] text-white shadow-[0_28px_70px_-30px_rgba(54,65,79,.8)]",
    glow: "bg-white",
    icon: "bg-[#eef2f5] text-[#3d4855]",
  },
  agency: {
    Icon: Crown,
    tier: "Diamond",
    eyebrow: "Best value",
    description: "Serious capacity for teams and property managers.",
    card: "border-[#61cde2] bg-gradient-to-br from-[#071827] via-[#0b4a67] to-[#4fc4dc] text-white shadow-[0_28px_70px_-26px_rgba(4,76,108,.85)]",
    glow: "bg-[#b9f5ff]",
    icon: "bg-[#dffaff] text-[#07536c]",
  },
  enterprise: {
    Icon: Building2,
    tier: "Gold",
    eyebrow: "Maximum scale",
    description: "High-capacity tools for large, ambitious portfolios.",
    card: "border-[#e8b946] bg-gradient-to-br from-[#3a2700] via-[#996300] to-[#e0a82e] text-white shadow-[0_28px_70px_-26px_rgba(130,83,0,.8)]",
    glow: "bg-[#ffe8a0]",
    icon: "bg-[#fff1bd] text-[#725000]",
  },
} satisfies Record<SubscriptionPlan, {
  Icon: typeof ShieldCheck;
  tier: string;
  eyebrow: string;
  description: string;
  card: string;
  glow: string;
  icon: string;
}>;

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString("en-KE", { dateStyle: "long" }) : "No expiry";
}

export function Subscription() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const subscription = useQuery({
    queryKey: ["subscription"],
    queryFn: () => api<SubscriptionOverview>("/subscription"),
  });
  const [plan, setPlan] = useState<(typeof paidPlans)[number]>("standard");
  const [transactionCode, setTransactionCode] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const submit = useMutation({
    mutationFn: async () => {
      if (!proof) throw new Error("Upload your payment screenshot or PDF");
      const body = new FormData();
      body.append("plan", plan);
      body.append("transactionCode", transactionCode);
      body.append("proof", proof);
      return api("/subscription/payments", { method: "POST", body });
    },
    onSuccess: async () => {
      toast("Payment submitted for review");
      setTransactionCode("");
      setProof(null);
      await queryClient.invalidateQueries({ queryKey: ["subscription"] });
    },
    onError: (error: Error) => toast(error.message, "error"),
  });
  if (subscription.isLoading) return <main className="mx-auto min-h-[65vh] max-w-7xl animate-pulse px-5 py-12"><div className="h-12 w-72 rounded bg-ink/10"/><div className="mt-8 h-80 rounded-3xl bg-ink/10"/></main>;
  if (subscription.isError || !subscription.data) return <main className="mx-auto max-w-7xl px-5 py-12"><ErrorState message={subscription.error?.message || "Could not load subscription"} retry={() => subscription.refetch()}/></main>;
  const data = subscription.data;
  const current = data.plans[data.plan];
  const pending = data.latestPayment?.status === "pending";
  return <main className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
    <p className="eyebrow">Host subscription</p>
    <div className="flex flex-wrap items-end justify-between gap-5"><div><h1 className="font-display text-5xl">Room to grow.</h1><p className="mt-2 text-ink/55 dark:text-white/55">Choose the listing capacity that fits your portfolio.</p></div><Button asChild variant="outline"><Link to="/dashboard">Back to dashboard</Link></Button></div>

    <section className="mt-9 grid gap-5 rounded-3xl bg-forest p-7 text-white sm:grid-cols-2 lg:grid-cols-4">
      <div><p className="text-xs font-bold uppercase tracking-widest text-white/55">Current plan</p><p className="mt-2 text-3xl font-extrabold">{current.name}</p></div>
      <div><p className="text-xs font-bold uppercase tracking-widest text-white/55">Active listings</p><p className="mt-2 text-3xl font-extrabold">{data.activeListings}</p></div>
      <div><p className="text-xs font-bold uppercase tracking-widest text-white/55">Listing limit</p><p className="mt-2 flex items-center gap-2 text-3xl font-extrabold">{data.listingLimit === null ? <><InfinityIcon/>Unlimited</> : data.listingLimit}</p></div>
      <div><p className="text-xs font-bold uppercase tracking-widest text-white/55">Expires</p><p className="mt-2 text-lg font-extrabold">{data.isAdminExempt ? "Admin exemption" : formatDate(data.expiresAt)}</p></div>
    </section>

    <section className="mt-12"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Available plans</p><h2 className="section-title">Choose how far you want to grow</h2></div><p className="max-w-sm text-sm leading-6 text-ink/50 dark:text-white/50">Every paid plan lasts 30 days. Renewals add another 30 days to any time you have remaining.</p></div>
      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">{(Object.keys(data.plans) as SubscriptionPlan[]).map(value => {
        const item = data.plans[value];
        const presentation = planPresentation[value];
        const PlanIcon = presentation.Icon;
        const selected = plan === value;
        const features = [
          `${item.listingLimit === null ? "Unlimited" : item.listingLimit} active listings`,
          "Up to 8 photos per listing",
          "Tenant inquiry management",
          "Views, saves & inquiry statistics",
          "Host identity verification badge",
          ...(item.price ? ["30-day access with rollover renewal"] : ["Free with no expiry"]),
        ];
        return <article key={value} className={`group relative isolate flex min-w-0 flex-col overflow-hidden rounded-3xl border p-5 transition duration-300 hover:-translate-y-1.5 hover:shadow-lift ${presentation.card} ${selected ? "ring-2 ring-coral ring-offset-2 ring-offset-cream dark:ring-offset-ink" : ""}`}>
          <div className={`pointer-events-none absolute -right-14 -top-16 -z-10 h-36 w-36 rounded-full opacity-30 blur-3xl transition duration-500 group-hover:scale-125 ${presentation.glow}`}/>
          <div className="flex min-h-10 items-start justify-between gap-2"><span className={`grid h-10 w-10 place-items-center rounded-xl shadow-sm ${presentation.icon}`}><PlanIcon size={19}/></span>{value === "agency" && <span className="inline-flex items-center gap-1 rounded-full bg-[#dffaff] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-[#07536c]"><Sparkles size={11}/>Popular</span>}{data.plan === value && value !== "agency" && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-white">Current</span>}</div>
          <div className="mt-5 flex flex-wrap items-center gap-1.5"><span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.16em]">{presentation.tier}</span><span className="text-[9px] font-bold uppercase tracking-wider text-white/50">{presentation.eyebrow}</span></div>
          <h3 className="mt-2 break-words font-display text-3xl">{item.name}</h3>
          <p className="mt-1.5 min-h-10 text-xs leading-5 text-white/65">{presentation.description}</p>
          <div className="my-4 h-px bg-white/15"/>
          <div className="flex flex-wrap items-end gap-x-1.5 gap-y-1"><p className="text-2xl font-extrabold tracking-tight">{item.price ? `KSh ${item.price.toLocaleString()}` : "Free"}</p>{item.price > 0 && <span className="pb-0.5 text-[10px] text-white/50">/ 30 days</span>}</div>
          <p className="mt-4 text-[9px] font-extrabold uppercase tracking-[.16em] text-white/45">Included</p>
          <ul className="mt-2.5 space-y-2">{features.map(feature => <li key={feature} className="flex items-start gap-2 text-[11px] leading-4 text-white/80"><span className="grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full bg-white/15"><Check size={9}/></span>{feature}</li>)}</ul>
          {value !== "starter" && !data.isAdminExempt && <button type="button" onClick={() => setPlan(value)} className={`mt-5 flex h-10 w-full items-center justify-center gap-1.5 rounded-full text-xs font-extrabold transition ${selected ? "bg-coral text-white shadow-lg shadow-coral/20" : "bg-white text-forest hover:bg-[#e8f4ed]"}`}>{selected ? <><BadgeCheck size={15}/>Selected</> : <>Choose {item.name}<Rocket size={14}/></>}</button>}
        </article>;
      })}</div>
    </section>

    {!data.isAdminExempt && <div className="mt-12 grid gap-7 lg:grid-cols-[.9fr_1.1fr]">
      <section className="rounded-3xl bg-sand p-7 dark:bg-white/5 sm:p-9"><CreditCard className="text-coral"/><h2 className="mt-5 font-display text-3xl">Pay with M-Pesa</h2><ol className="mt-5 space-y-4 text-sm leading-6"><li><strong>1.</strong> Open M-Pesa and choose Lipa na M-Pesa.</li><li><strong>2.</strong> Choose Pochi la Biashara and enter <strong className="select-all text-lg">{data.paymentNumber}</strong>.</li><li><strong>3.</strong> Pay exactly <strong>KSh {data.plans[plan].price.toLocaleString()}</strong>.</li><li><strong>4.</strong> Keep the confirmation message and submit its code and proof.</li></ol><p className="mt-6 flex gap-2 text-xs text-ink/50 dark:text-white/50"><ShieldCheck className="shrink-0 text-leaf" size={17}/>Payments are reviewed manually. Your plan activates after an administrator confirms the transaction.</p></section>
      <section className="rounded-3xl border border-ink/10 bg-white p-7 dark:bg-white/5 sm:p-9"><h2 className="font-display text-3xl">Submit payment</h2>
        {pending ? <div className="mt-7"><EmptyState title="Payment awaiting review" message={`Your ${data.latestPayment?.plan} payment (${data.latestPayment?.transactionCode}) was submitted on ${formatDate(data.latestPayment?.submittedAt || null)}.`}/></div> : <form className="mt-7 space-y-5" onSubmit={event => { event.preventDefault(); submit.mutate(); }}>
          <div><p className="text-sm font-bold">Selected plan</p><div className="mt-2 grid grid-cols-3 gap-2">{paidPlans.map(value => <button type="button" key={value} onClick={() => setPlan(value)} className={`rounded-xl border px-3 py-3 text-xs font-bold capitalize ${plan === value ? "border-leaf bg-leaf text-white" : "border-ink/10"}`}>{value}</button>)}</div></div>
          <label className="block text-sm font-bold">M-Pesa transaction code<Input className="mt-2 uppercase" minLength={8} maxLength={20} pattern="[A-Za-z0-9]{8,20}" required value={transactionCode} onChange={event => setTransactionCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="e.g. TGH2ABC123"/></label>
          <label className="block text-sm font-bold">Screenshot or PDF<span className="mt-2 flex min-h-28 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-ink/15 p-4 text-center"><span><FileUp className="mx-auto text-leaf"/><span className="mt-2 block text-sm">{proof?.name || "Choose payment proof"}</span><small className="text-ink/40">JPG, PNG, WebP or PDF · max 5 MB</small></span></span><input className="sr-only" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => setProof(event.target.files?.[0] || null)}/></label>
          <Button disabled={submit.isPending || transactionCode.length < 8 || !proof} className="w-full">{submit.isPending ? <><Loader2 className="animate-spin" size={17}/>Submitting…</> : "Submit for review"}</Button>
        </form>}
        {data.latestPayment && !pending && <div className={`mt-7 rounded-2xl p-5 text-sm ${data.latestPayment.status === "approved" ? "bg-leaf/10" : "bg-red-50 text-red-800"}`}><p className="flex items-center gap-2 font-bold">{data.latestPayment.status === "approved" ? <BadgeCheck size={18}/> : <Clock3 size={18}/>}Latest payment: <span className="capitalize">{data.latestPayment.status}</span></p>{data.latestPayment.rejectionReason && <p className="mt-2">Reason: {data.latestPayment.rejectionReason}</p>}</div>}
      </section>
    </div>}
  </main>;
}
