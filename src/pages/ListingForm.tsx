import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { Button, Input, Select, Textarea } from "../components/ui";
import { categoryLabel, counties, propertyCategories } from "../data/constants";
import { useAmenities } from "../hooks/useProperties";
import { api } from "../lib/api";
import { compressImage } from "../lib/images";
import { useToast } from "../providers/ToastProvider";
import type { Amenity, PropertyImage, PropertyStatus } from "../types";

const numeric = z.string().regex(/^\d+$/, "Enter a valid number");
const optionalNumeric = z.string().refine(value => !value || /^\d+$/.test(value), "Enter a valid number");
const schema = z.object({
  title: z.string().min(8).max(120), description: z.string().min(30).max(4000),
  price: numeric, listingType: z.enum(["rent", "airbnb"]), propertyType: z.enum(propertyCategories),
  bedrooms: numeric, bathrooms: numeric, squareFeet: optionalNumeric,
  estate: z.string().min(2).max(80), town: z.string().min(2).max(80), county: z.string().min(2),
  approximateLocation: z.string().max(180), amenityIds: z.array(z.string()),
  maxGuests: optionalNumeric, cleaningFee: optionalNumeric, checkInTime: z.string(),
  checkOutTime: z.string(), minimumNights: optionalNumeric, houseRules: z.string().max(2000),
}).superRefine((values, ctx) => {
  if (values.listingType === "airbnb" && !values.maxGuests) ctx.addIssue({ code: "custom", path: ["maxGuests"], message: "Maximum guests is required" });
});
type FormValues = z.infer<typeof schema>;
type ManagedProperty = {
  id: string; title: string; description: string; price: number; listingType: "rent" | "airbnb";
  propertyType: FormValues["propertyType"]; bedrooms: number; bathrooms: number; squareFeet: number | null;
  estate: string; town: string; county: string; approximateLocation: string | null; status: PropertyStatus;
  maxGuests: number | null; cleaningFee: number | null; checkInTime: string | null; checkOutTime: string | null;
  minimumNights: number | null; houseRules: string | null; amenities: Amenity[]; images: PropertyImage[];
};
const defaults: FormValues = {
  title: "", description: "", price: "", listingType: "rent", propertyType: "apartment",
  bedrooms: "1", bathrooms: "1", squareFeet: "", estate: "", town: "", county: "Nairobi",
  approximateLocation: "", amenityIds: [], maxGuests: "", cleaningFee: "", checkInTime: "14:00",
  checkOutTime: "10:00", minimumNights: "1", houseRules: "",
};

export function ListingForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const amenities = useAmenities();
  const property = useQuery({ queryKey: ["host", "property", id], queryFn: () => api<ManagedProperty>(`/properties/manage/${id}`), enabled: editing });
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults });
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  useEffect(() => {
    if (!property.data) return;
    const p = property.data;
    form.reset({
      title: p.title, description: p.description, price: String(p.price), listingType: p.listingType,
      propertyType: p.propertyType, bedrooms: String(p.bedrooms), bathrooms: String(p.bathrooms),
      squareFeet: p.squareFeet ? String(p.squareFeet) : "", estate: p.estate, town: p.town,
      county: p.county, approximateLocation: p.approximateLocation || "",
      amenityIds: p.amenities.map(item => item.id), maxGuests: p.maxGuests ? String(p.maxGuests) : "",
      cleaningFee: p.cleaningFee != null ? String(p.cleaningFee) : "", checkInTime: p.checkInTime || "14:00",
      checkOutTime: p.checkOutTime || "10:00", minimumNights: p.minimumNights ? String(p.minimumNights) : "1",
      houseRules: p.houseRules || "",
    });
  }, [property.data, form]);
  const listingType = form.watch("listingType");
  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const payload = {
        ...values,
        price: Number(values.price), bedrooms: Number(values.bedrooms), bathrooms: Number(values.bathrooms),
        squareFeet: values.squareFeet ? Number(values.squareFeet) : null,
        approximateLocation: values.approximateLocation || null,
        maxGuests: values.listingType === "airbnb" && values.maxGuests ? Number(values.maxGuests) : null,
        cleaningFee: values.listingType === "airbnb" && values.cleaningFee ? Number(values.cleaningFee) : null,
        minimumNights: values.listingType === "airbnb" && values.minimumNights ? Number(values.minimumNights) : null,
        checkInTime: values.listingType === "airbnb" ? values.checkInTime : null,
        checkOutTime: values.listingType === "airbnb" ? values.checkOutTime : null,
        houseRules: values.listingType === "airbnb" ? values.houseRules || null : null,
      };
      const result = await api<{ id: string }>(editing ? `/properties/${id}` : "/properties", { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) });
      const propertyId = id || result.id;
      if (files.length) {
        const body = new FormData();
        files.forEach(file => body.append("images", file));
        await api(`/properties/${propertyId}/images`, { method: "POST", body });
      }
      return propertyId;
    },
    onSuccess: async () => {
      toast(editing ? "Listing changes saved" : "Listing submitted for verification");
      await queryClient.invalidateQueries({ queryKey: ["host"] });
      navigate("/dashboard");
    },
    onError: (error: Error) => toast(error.message, "error"),
  });
  const deleteImage = useMutation({
    mutationFn: (imageId: string) => api(`/properties/${id}/images/${imageId}`, { method: "DELETE" }),
    onSuccess: async () => { toast("Image removed"); await property.refetch(); },
    onError: (error: Error) => toast(error.message, "error"),
  });
  const selectImages = async (selected: FileList | null) => {
    if (!selected) return;
    const available = 8 - (property.data?.images.length || 0) - files.length;
    if (selected.length > available) return toast(`You can add ${available} more image${available === 1 ? "" : "s"}`, "error");
    try {
      setProcessing(true);
      const compressed = await Promise.all(Array.from(selected).map(file => compressImage(file)));
      setFiles(current => [...current, ...compressed]);
    } catch (error) { toast(error instanceof Error ? error.message : "Image processing failed", "error"); }
    finally { setProcessing(false); }
  };
  const error = (name: keyof FormValues) => form.formState.errors[name]?.message;
  return <main className="mx-auto max-w-5xl px-5 py-10 lg:px-8">
    <Link to="/dashboard" className="flex items-center gap-1 text-sm font-bold text-ink/55 dark:text-white/55"><ArrowLeft size={17}/>Back to dashboard</Link>
    <div className="mt-6"><p className="eyebrow">{editing ? "Edit property" : "New property"}</p><h1 className="font-display text-5xl">{editing ? "Keep your listing accurate." : "Show people their next home."}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-ink/55 dark:text-white/55">Be precise and honest. Every listing is reviewed by our trust team before it becomes public.</p></div>
    <form onSubmit={form.handleSubmit(values => mutation.mutate(values))} className="mt-10 space-y-8">
      <Section title="The essentials" description="A clear title and useful description make a strong first impression.">
        <Field label="Listing title" error={error("title")} wide><Input placeholder="e.g. Sunlit two-bedroom near Yaya Centre" {...form.register("title")}/></Field>
        <Field label="Description" error={error("description")} wide><Textarea className="min-h-36" placeholder="Describe the rooms, natural light, compound, access and what makes this home special…" {...form.register("description")}/></Field>
        <Field label="Listing type" error={error("listingType")}><Select {...form.register("listingType")}><option value="rent">Long-term rent</option><option value="airbnb">Airbnb / short stay</option></Select></Field>
        <Field label="Property category" error={error("propertyType")}><Select {...form.register("propertyType")}>{propertyCategories.map(type => <option key={type} value={type}>{categoryLabel(type)}</option>)}</Select></Field>
        <Field label={listingType === "airbnb" ? "Price per night (KSh)" : "Monthly rent (KSh)"} error={error("price")}><Input inputMode="numeric" placeholder="45000" {...form.register("price")}/></Field>
        <Field label="Square footage (optional)" error={error("squareFeet")}><Input inputMode="numeric" placeholder="950" {...form.register("squareFeet")}/></Field>
        <Field label="Bedrooms" error={error("bedrooms")}><Input inputMode="numeric" {...form.register("bedrooms")}/></Field>
        <Field label="Bathrooms" error={error("bathrooms")}><Input inputMode="numeric" {...form.register("bathrooms")}/></Field>
      </Section>
      <Section title="Location" description="Only an approximate location is shown publicly for safety.">
        <Field label="County" error={error("county")}><Select {...form.register("county")}>{counties.map(county => <option key={county}>{county}</option>)}</Select></Field>
        <Field label="Town" error={error("town")}><Input placeholder="Nairobi" {...form.register("town")}/></Field>
        <Field label="Estate / neighbourhood" error={error("estate")}><Input placeholder="Kilimani" {...form.register("estate")}/></Field>
        <Field label="Approximate location" error={error("approximateLocation")}><Input placeholder="Near Yaya Centre" {...form.register("approximateLocation")}/></Field>
      </Section>
      {listingType === "airbnb" && <Section title="Short-stay details" description="Set expectations clearly. Online booking is not enabled; guests contact you directly.">
        <Field label="Maximum guests" error={error("maxGuests")}><Input inputMode="numeric" {...form.register("maxGuests")}/></Field>
        <Field label="Cleaning fee (KSh)" error={error("cleaningFee")}><Input inputMode="numeric" {...form.register("cleaningFee")}/></Field>
        <Field label="Check-in time" error={error("checkInTime")}><Input type="time" {...form.register("checkInTime")}/></Field>
        <Field label="Check-out time" error={error("checkOutTime")}><Input type="time" {...form.register("checkOutTime")}/></Field>
        <Field label="Minimum nights" error={error("minimumNights")}><Input inputMode="numeric" {...form.register("minimumNights")}/></Field>
        <Field label="House rules" error={error("houseRules")} wide><Textarea placeholder="No parties, quiet hours after 10pm…" {...form.register("houseRules")}/></Field>
      </Section>}
      <Section title="Amenities" description="Select everything guests or tenants can reliably expect.">
        <div className="col-span-full grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{amenities.data?.map(amenity => <label key={amenity.id} className="flex items-center gap-3 rounded-xl border border-ink/10 p-3 text-sm"><input type="checkbox" value={amenity.id} {...form.register("amenityIds")} className="h-4 w-4 accent-leaf"/><span><strong>{amenity.name}</strong><small className="block text-ink/40">{amenity.category}</small></span></label>)}</div>
      </Section>
      <Section title="Photos" description="Upload up to 8 bright, recent images. They are compressed before upload to save data.">
        <div className="col-span-full grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {property.data?.images.map(image => <div key={image.id} className="group relative overflow-hidden rounded-2xl"><img src={image.url} alt="" className="h-40 w-full object-cover"/><button type="button" onClick={() => deleteImage.mutate(image.id)} className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-white text-red-600 opacity-90"><Trash2 size={16}/></button></div>)}
          {files.map((file, index) => <div key={`${file.name}-${index}`} className="group relative overflow-hidden rounded-2xl"><img src={URL.createObjectURL(file)} alt="" className="h-40 w-full object-cover"/><button type="button" onClick={() => setFiles(current => current.filter((_, itemIndex) => itemIndex !== index))} className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-white text-red-600"><Trash2 size={16}/></button></div>)}
          {(property.data?.images.length || 0) + files.length < 8 && <label className="grid h-40 cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-ink/15 text-center hover:border-leaf"><span>{processing ? <Loader2 className="mx-auto animate-spin"/> : <ImagePlus className="mx-auto text-leaf"/>}<strong className="mt-2 block text-sm">{processing ? "Compressing…" : "Add photos"}</strong><small className="text-ink/40">JPEG, PNG or WebP</small></span><input disabled={processing} type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={event => selectImages(event.target.files)}/></label>}
        </div>
      </Section>
      <div className="sticky bottom-4 flex items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-cream/95 p-4 shadow-lift backdrop-blur dark:bg-[#20332b]/95"><p className="hidden text-xs text-ink/50 sm:block">{editing ? "Changes may be reviewed again." : "Your listing will start as Pending."}</p><Button disabled={mutation.isPending || processing} type="submit" className="ml-auto min-w-44">{mutation.isPending ? <><Loader2 className="animate-spin" size={17}/>Saving…</> : <><UploadCloud size={17}/>{editing ? "Save changes" : "Submit listing"}</>}</Button></div>
    </form>
  </main>;
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <section className="rounded-3xl border border-ink/10 bg-white p-6 dark:bg-white/5 sm:p-8"><h2 className="text-2xl font-extrabold">{title}</h2><p className="mt-1 text-sm text-ink/50 dark:text-white/50">{description}</p><div className="mt-6 grid gap-5 sm:grid-cols-2">{children}</div></section>;
}
function Field({ label, error, wide, children }: { label: string; error?: string; wide?: boolean; children: React.ReactNode }) {
  return <label className={`block text-sm font-bold ${wide ? "sm:col-span-2" : ""}`}>{label}<div className="mt-2">{children}</div>{error && <span className="mt-1 block text-xs text-red-600">{error}</span>}</label>;
}
