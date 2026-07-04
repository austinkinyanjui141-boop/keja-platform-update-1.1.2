import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { EmptyState, ErrorState } from "../components/States";
import { Button } from "../components/ui";
import { api } from "../lib/api";
import { useToast } from "../providers/ToastProvider";
import type { Notification } from "../types";

export function Notifications() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: () => api<Notification[]>("/notifications") });
  const readAll = useMutation({
    mutationFn: () => api("/notifications/read-all", { method: "POST" }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["notifications"] }); toast("All caught up"); },
  });
  const read = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
  return <main className="mx-auto min-h-[65vh] max-w-3xl px-5 py-12">
    <div className="flex items-end justify-between gap-4"><div><p className="eyebrow">Stay in the loop</p><h1 className="flex items-center gap-3 font-display text-5xl">Notifications <Bell className="text-coral"/></h1></div>{notifications.data?.some(item => !item.readAt) && <Button variant="outline" onClick={() => readAll.mutate()}><CheckCheck size={17}/>Mark all read</Button>}</div>
    <div className="mt-8">{notifications.isError ? <ErrorState message={notifications.error.message}/> : !notifications.data?.length && !notifications.isLoading ? <EmptyState title="Nothing new" message="Price changes, availability updates and saved search matches will appear here."/> : <div className="divide-y divide-ink/10 rounded-3xl border border-ink/10 bg-white px-6 dark:bg-white/5">{notifications.data?.map(item => <button key={item.id} onClick={() => !item.readAt && read.mutate(item.id)} className="flex w-full gap-4 py-5 text-left"><span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${item.readAt ? "bg-ink/15" : "bg-coral"}`}/><span><strong className={item.readAt ? "text-ink/60 dark:text-white/60" : ""}>{item.title}</strong><span className="mt-1 block text-sm leading-6 text-ink/55 dark:text-white/55">{item.body}</span><span className="mt-2 block text-xs text-ink/35">{new Date(item.createdAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</span></span></button>)}</div>}</div>
  </main>;
}
