import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "./ui";

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: count }).map((_, index) => <div key={index} className="overflow-hidden rounded-3xl border border-ink/5 bg-white dark:bg-white/5"><div className="h-56 animate-pulse bg-ink/10"/><div className="space-y-3 p-5"><div className="h-3 w-20 animate-pulse rounded bg-ink/10"/><div className="h-6 w-4/5 animate-pulse rounded bg-ink/10"/><div className="h-4 w-2/3 animate-pulse rounded bg-ink/10"/></div></div>)}</div>;
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: React.ReactNode }) {
  return <div className="grid min-h-64 place-items-center rounded-3xl border border-dashed border-ink/15 p-8 text-center"><div><Inbox className="mx-auto text-ink/25" size={38}/><h3 className="mt-4 text-xl font-extrabold">{title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-ink/50 dark:text-white/50">{message}</p>{action && <div className="mt-5">{action}</div>}</div></div>;
}

export function ErrorState({ message = "We couldn’t load this right now.", retry }: { message?: string; retry?: () => void }) {
  return <div className="grid min-h-64 place-items-center rounded-3xl bg-red-50 p-8 text-center dark:bg-red-950/20"><div><AlertCircle className="mx-auto text-red-500" size={38}/><h3 className="mt-4 text-xl font-extrabold">Something went wrong</h3><p className="mt-2 text-sm text-ink/55 dark:text-white/55">{message}</p>{retry && <Button onClick={retry} variant="outline" className="mt-5"><RefreshCw size={16}/>Try again</Button>}</div></div>;
}
