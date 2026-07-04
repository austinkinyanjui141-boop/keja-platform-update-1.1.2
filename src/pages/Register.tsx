import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Building2, Eye, EyeOff, Search } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Button, Input } from "../components/ui";
import { api } from "../lib/api";
import { derivePasswordProof } from "../lib/password";
import { useAuth } from "../providers/AuthProvider";
import type { User } from "../types";

const schema = z.object({
  name: z.string().min(2, "Enter your full name"),
  email: z.email("Enter a valid email"),
  phone: z.string().min(7, "Enter a valid phone number").optional().or(z.literal("")),
  password: z.string().min(8, "Use at least 8 characters"),
  role: z.enum(["tenant", "host"]),
});
type FormValues = z.infer<typeof schema>;

export function Register() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [serverError, setServerError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { role: params.get("role") === "host" ? "host" : "tenant", name: "", email: "", phone: "", password: "" },
  });
  const submit = async (values: FormValues) => {
    try {
      setServerError("");
      const password = await derivePasswordProof(values.password);
      const user = await api<User>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          phone: values.phone || undefined,
          role: values.role,
          ...password,
        }),
      });
      await refresh();
      navigate(user.role === "host" ? "/dashboard/listings/new" : "/explore");
    } catch (error) { setServerError(error instanceof Error ? error.message : "Unable to create account"); }
  };
  const role = form.watch("role");
  return <main className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl items-center gap-12 px-5 py-14 lg:grid-cols-2">
    <div><p className="eyebrow">Join the community</p><h1 className="font-display text-5xl sm:text-6xl">A better property journey starts here.</h1><p className="mt-5 max-w-lg leading-7 text-ink/60 dark:text-white/60">Whether you’re searching for your next room or sharing a home with Kenya, Keja gives you simple tools and stronger trust.</p></div>
    <form onSubmit={form.handleSubmit(submit)} className="rounded-[2rem] border border-ink/10 bg-white p-6 shadow-lift dark:bg-white/5 sm:p-9">
      <h2 className="text-2xl font-extrabold">Create your account</h2><p className="mt-2 text-sm text-ink/50">Already a member? <Link to="/login" className="font-bold text-coral">Sign in</Link></p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => form.setValue("role", "tenant")} className={`rounded-2xl border p-4 text-left ${role === "tenant" ? "border-leaf bg-leaf/5" : "border-ink/10"}`}><Search className="text-leaf" size={20}/><strong className="mt-3 block text-sm">I’m looking</strong><span className="text-xs text-ink/50">Tenant account</span></button>
        <button type="button" onClick={() => form.setValue("role", "host")} className={`rounded-2xl border p-4 text-left ${role === "host" ? "border-leaf bg-leaf/5" : "border-ink/10"}`}><Building2 className="text-leaf" size={20}/><strong className="mt-3 block text-sm">I have a property</strong><span className="text-xs text-ink/50">Host account</span></button>
      </div>
      {serverError && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{serverError}</p>}
      <label className="mt-5 block text-sm font-bold">Full name<Input className="mt-2" autoComplete="name" {...form.register("name")}/><FieldError message={form.formState.errors.name?.message}/></label>
      <label className="mt-4 block text-sm font-bold">Email address<Input className="mt-2" type="email" autoComplete="email" {...form.register("email")}/><FieldError message={form.formState.errors.email?.message}/></label>
      <label className="mt-4 block text-sm font-bold">Phone number <span className="font-normal text-ink/40">(optional)</span><Input className="mt-2" type="tel" autoComplete="tel" placeholder="+254 7…" {...form.register("phone")}/><FieldError message={form.formState.errors.phone?.message}/></label>
      <label className="mt-4 block text-sm font-bold">Password<span className="relative mt-2 block"><Input className="pr-12" type={showPassword ? "text" : "password"} autoComplete="new-password" {...form.register("password")}/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)} className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-full text-ink/50 hover:bg-ink/5 dark:text-white/60">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span><FieldError message={form.formState.errors.password?.message}/></label>
      <Button disabled={form.formState.isSubmitting} type="submit" className="mt-6 w-full">{form.formState.isSubmitting ? "Creating account…" : "Create account"}<ArrowRight size={17}/></Button>
    </form>
  </main>;
}

function FieldError({ message }: { message?: string }) { return message ? <span className="mt-1 block text-xs text-red-600">{message}</span> : null; }
