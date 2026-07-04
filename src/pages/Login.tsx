import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button, Input } from "../components/ui";
import { api } from "../lib/api";
import { derivePasswordProof, type PasswordChallenge } from "../lib/password";
import { useAuth } from "../providers/AuthProvider";
import type { User } from "../types";

const schema = z.object({ email: z.email("Enter a valid email"), password: z.string().min(8, "Use at least 8 characters") });
type FormValues = z.infer<typeof schema>;

export function Login() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const submit = async (values: FormValues) => {
    try {
      setServerError("");
      const challenge = await api<PasswordChallenge>("/auth/password-challenge", {
        method: "POST",
        body: JSON.stringify({ email: values.email }),
      });
      const { passwordProof } = await derivePasswordProof(values.password, challenge);
      const user = await api<User>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: values.email, passwordProof }),
      });
      await refresh();
      const requested = (location.state as { from?: string } | null)?.from;
      navigate(requested || (user.role === "admin" ? "/admin" : user.role === "host" ? "/dashboard" : "/"));
    } catch (error) { setServerError(error instanceof Error ? error.message : "Unable to sign in"); }
  };
  return <main className="grid min-h-[calc(100vh-5rem)] lg:grid-cols-2">
    <div className="hidden bg-forest p-14 text-white lg:flex lg:flex-col lg:justify-between"><Link to="/" className="text-2xl font-extrabold">Keja<span className="text-coral">.</span></Link><div><p className="font-display text-5xl leading-tight">Find somewhere that feels like yours.</p><div className="mt-8 space-y-3 text-sm text-white/70">{["Save homes you love", "Get price and availability alerts", "Contact verified hosts"].map(item => <p key={item} className="flex items-center gap-2"><Check size={16} className="text-[#a7d7bd]"/>{item}</p>)}</div></div><p className="text-xs text-white/40">Built for Kenya, county by county.</p></div>
    <div className="grid place-items-center px-5 py-16"><form onSubmit={handleSubmit(submit)} className="w-full max-w-md">
      <p className="eyebrow">Welcome back</p><h1 className="font-display text-5xl">Sign in to Keja.</h1><p className="mt-3 text-sm text-ink/55 dark:text-white/55">New here? <Link className="font-bold text-coral" to="/register">Create an account</Link></p>
      {serverError && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{serverError}</p>}
      <label className="mt-8 block text-sm font-bold">Email address<Input className="mt-2" type="email" autoComplete="email" {...register("email")}/>{errors.email && <span className="mt-1 block text-xs text-red-600">{errors.email.message}</span>}</label>
      <label className="mt-5 block text-sm font-bold">Password<span className="relative mt-2 block"><Input className="pr-12" type={showPassword ? "text" : "password"} autoComplete="current-password" {...register("password")}/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)} className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-full text-ink/50 hover:bg-ink/5 dark:text-white/60">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span>{errors.password && <span className="mt-1 block text-xs text-red-600">{errors.password.message}</span>}</label>
      <Button disabled={isSubmitting} className="mt-7 w-full" type="submit">{isSubmitting ? "Signing in…" : "Sign in"} <ArrowRight size={17}/></Button>
    </form></div>
  </main>;
}
