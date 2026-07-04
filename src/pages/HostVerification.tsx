import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Clock3, FileCheck2, Loader2, Phone, ShieldCheck, UploadCloud, XCircle } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Input, Select } from "../components/ui";
import { api } from "../lib/api";
import { useToast } from "../providers/ToastProvider";

type VerificationStatus = {
  verification: {
    id: string;
    phone: string;
    idType: "national_id" | "passport";
    status: "pending" | "approved" | "rejected";
    rejectionReason: string | null;
    submittedAt: string;
    reviewedAt: string | null;
  } | null;
};

export function HostVerification() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const status = useQuery({ queryKey: ["verification", "status"], queryFn: () => api<VerificationStatus>("/verification/status") });
  const [phone, setPhone] = useState("");
  const [idType, setIdType] = useState<"national_id" | "passport">("national_id");
  const [idDocument, setIdDocument] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);

  const submit = useMutation({
    mutationFn: () => {
      if (!idDocument || !selfie) throw new Error("Add your identity document and selfie");
      const body = new FormData();
      body.append("phone", phone);
      body.append("idType", idType);
      body.append("idDocument", idDocument);
      body.append("selfie", selfie);
      return api("/verification/submit", { method: "POST", body });
    },
    onSuccess: async () => {
      toast("Identity submitted for review");
      await queryClient.invalidateQueries({ queryKey: ["verification"] });
    },
    onError: (error: Error) => toast(error.message, "error"),
  });
  const verification = status.data?.verification;
  return <main className="mx-auto min-h-[70vh] max-w-4xl px-5 py-10 lg:px-8">
    <Link to="/dashboard" className="flex items-center gap-1 text-sm font-bold text-ink/55 dark:text-white/55"><ArrowLeft size={17}/>Back to dashboard</Link>
    <div className="mt-7"><p className="eyebrow">Host trust</p><h1 className="font-display text-5xl">Verify your identity.</h1><p className="mt-4 max-w-2xl leading-7 text-ink/60 dark:text-white/60">A quick identity check helps renters know there is a real person behind your listings. It does not claim that Keja has verified property ownership.</p></div>

    {verification?.status === "approved" ? <div className="mt-10 rounded-3xl bg-leaf/10 p-8"><ShieldCheck className="text-leaf" size={40}/><h2 className="mt-5 text-2xl font-extrabold">Identity verified</h2><p className="mt-2 text-sm text-ink/60 dark:text-white/60">Your profile and listings now display the Identity Verified badge.</p></div>
      : verification?.status === "pending" ? <div className="mt-10 rounded-3xl bg-amber-50 p-8 dark:bg-amber-950/20"><Clock3 className="text-amber-600" size={40}/><h2 className="mt-5 text-2xl font-extrabold">Review in progress</h2><p className="mt-2 text-sm text-ink/60 dark:text-white/60">Your documents were submitted on {new Date(verification.submittedAt).toLocaleDateString("en-KE", { dateStyle: "medium" })}. An admin will compare your selfie and identity document.</p></div>
        : <>
          {verification?.status === "rejected" && <div className="mt-8 rounded-2xl bg-red-50 p-5 text-sm text-red-800 dark:bg-red-950/20 dark:text-red-200"><p className="flex items-center gap-2 font-bold"><XCircle size={18}/>Please submit again</p><p className="mt-2">{verification.rejectionReason}</p></div>}
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            <section className="rounded-3xl border border-ink/10 bg-white p-6 dark:bg-white/5 sm:p-8">
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-forest text-white"><Phone size={20}/></span><div><p className="text-xs font-bold uppercase tracking-wider text-leaf">Contact</p><h2 className="text-xl font-extrabold">Phone number</h2></div></div>
              <label className="mt-6 block text-sm font-bold">Kenyan phone number<Input className="mt-2" type="tel" placeholder="+254712345678" value={phone} onChange={event => setPhone(event.target.value.replace(/\s/g, ""))}/></label>
              <p className="mt-3 text-xs leading-5 text-ink/50 dark:text-white/50">We collect this as your contact number. It is not verified by SMS.</p>
            </section>
            <section className="rounded-3xl border border-ink/10 bg-white p-6 dark:bg-white/5 sm:p-8">
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-forest text-white"><FileCheck2 size={20}/></span><div><p className="text-xs font-bold uppercase tracking-wider text-leaf">Identity</p><h2 className="text-xl font-extrabold">ID and selfie</h2></div></div>
              <fieldset className="mt-6 space-y-4">
                <label className="block text-sm font-bold">Document type<Select className="mt-2" value={idType} onChange={event => setIdType(event.target.value as typeof idType)}><option value="national_id">National ID</option><option value="passport">Passport</option></Select></label>
                <FileField label="ID/passport image or PDF" accept="image/jpeg,image/png,image/webp,application/pdf" file={idDocument} onChange={setIdDocument}/>
                <FileField label="Clear selfie" accept="image/jpeg,image/png,image/webp" capture file={selfie} onChange={setSelfie}/>
                <Button disabled={submit.isPending || !phone || !idDocument || !selfie} onClick={() => submit.mutate()} className="w-full">{submit.isPending ? <><Loader2 className="animate-spin" size={17}/>Uploading…</> : <><UploadCloud size={17}/>Submit for review</>}</Button>
              </fieldset>
            </section>
          </div>
          <p className="mt-6 text-xs leading-5 text-ink/45 dark:text-white/45">Your documents are private and only accessible to authorized admins during verification. They are never displayed publicly.</p>
        </>}
  </main>;
}

function FileField({ label, accept, file, capture, onChange }: {
  label: string; accept: string; file: File | null; capture?: boolean; onChange: (file: File | null) => void;
}) {
  return <label className="block text-sm font-bold">{label}<span className="mt-2 flex min-h-20 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-ink/20 p-4"><UploadCloud className="shrink-0 text-leaf"/><span className="min-w-0 text-xs font-normal text-ink/50"><strong className="block truncate text-sm text-ink dark:text-white">{file?.name || "Choose file"}</strong>Maximum 5 MB</span></span><input className="sr-only" type="file" accept={accept} capture={capture ? "user" : undefined} onChange={event => onChange(event.target.files?.[0] || null)}/></label>;
}
