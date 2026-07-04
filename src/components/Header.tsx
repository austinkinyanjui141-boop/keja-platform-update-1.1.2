import { useQuery } from "@tanstack/react-query";
import { Bell, Heart, LogOut, Menu, Moon, Plus, Sun, UserRound, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../providers/AuthProvider";
import type { Notification } from "../types";
import { Button } from "./ui";

export function Header({ dark, toggleDark }: { dark: boolean; toggleDark: () => void }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const notifications = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<Notification[]>("/notifications"),
    enabled: Boolean(user),
    refetchInterval: 60_000,
  });
  const unread = notifications.data?.filter(item => !item.readAt).length ?? 0;
  const links = [
    ["/explore", "Find a home"],
    ["/explore?listingType=airbnb", "Short stays"],
    ...(user?.role === "host" || user?.role === "admin" ? [["/dashboard", "Host dashboard"]] : []),
    ...(user?.role === "host" || user?.role === "admin" ? [["/dashboard/subscription", "Plans"]] : []),
    ...(user?.role === "admin" ? [["/admin", "Admin"]] : []),
  ];
  const signOut = async () => { await logout(); navigate("/"); };
  return <header className="sticky top-0 z-50 border-b border-ink/5 bg-cream/90 backdrop-blur-xl dark:border-white/10 dark:bg-ink/90">
    <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 lg:px-8">
      <Link to="/" className="flex items-center gap-2 text-2xl font-extrabold tracking-tight"><span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-lg text-white">K</span>Keja<span className="text-coral">.</span></Link>
      <nav className="hidden items-center gap-7 md:flex">{links.map(([to, label]) => <NavLink key={to} to={to} className="text-sm font-semibold text-ink/70 hover:text-ink dark:text-white/70 dark:hover:text-white">{label}</NavLink>)}</nav>
      <div className="hidden items-center gap-1 md:flex">
        <button aria-label="Toggle colour theme" onClick={toggleDark} className="grid h-10 w-10 place-items-center rounded-full hover:bg-ink/5">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        {user ? <>
          <Link to="/notifications" aria-label={`${unread} unread notifications`} className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-ink/5"><Bell size={19}/>{unread > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-coral px-1 text-[10px] font-bold text-white">{unread}</span>}</Link>
          <Button asChild variant="ghost"><Link to="/favourites"><Heart size={17} />Saved</Link></Button>
          {user.role === "host" || user.role === "admin" ? <Button asChild><Link to="/dashboard/listings/new"><Plus size={17} />List a property</Link></Button> : null}
          <div className="ml-2 flex items-center gap-2 rounded-full bg-ink/5 py-1 pl-3 pr-1 dark:bg-white/10"><span className="max-w-24 truncate text-xs font-bold">{user.name}</span><button onClick={signOut} aria-label="Sign out" className="grid h-8 w-8 place-items-center rounded-full bg-white dark:bg-white/10"><LogOut size={15}/></button></div>
        </> : <><Button asChild variant="ghost"><Link to="/login">Sign in</Link></Button><Button asChild><Link to="/register"><UserRound size={17}/>Join Keja</Link></Button></>}
      </div>
      <button className="md:hidden" aria-label="Open menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
    </div>
    {open && <nav className="border-t border-ink/5 px-5 py-5 md:hidden">
      {links.map(([to, label]) => <Link onClick={() => setOpen(false)} key={to} to={to} className="block py-3 font-semibold">{label}</Link>)}
      {user ? <><Link onClick={() => setOpen(false)} to="/favourites" className="block py-3 font-semibold">Saved homes</Link><Link onClick={() => setOpen(false)} to="/notifications" className="block py-3 font-semibold">Notifications ({unread})</Link><button onClick={signOut} className="py-3 font-semibold text-coral">Sign out</button></> : <Link to="/login" className="block py-3 text-coral">Sign in</Link>}
    </nav>}
  </header>;
}
