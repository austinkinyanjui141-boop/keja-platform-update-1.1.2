import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Header } from "./components/Header";
import { ProtectedRoute } from "./components/ProtectedRoute";

const Admin = lazy(() => import("./pages/Admin").then(m => ({ default: m.Admin })));
const Dashboard = lazy(() => import("./pages/Dashboard").then(m => ({ default: m.Dashboard })));
const Explore = lazy(() => import("./pages/Explore").then(m => ({ default: m.Explore })));
const Favourites = lazy(() => import("./pages/Favourites").then(m => ({ default: m.Favourites })));
const Home = lazy(() => import("./pages/Home").then(m => ({ default: m.Home })));
const Login = lazy(() => import("./pages/Login").then(m => ({ default: m.Login })));
const Register = lazy(() => import("./pages/Register").then(m => ({ default: m.Register })));
const ListingForm = lazy(() => import("./pages/ListingForm").then(m => ({ default: m.ListingForm })));
const Notifications = lazy(() => import("./pages/Notifications").then(m => ({ default: m.Notifications })));
const HostVerification = lazy(() => import("./pages/HostVerification").then(m => ({ default: m.HostVerification })));
const PropertyDetails = lazy(() => import("./pages/PropertyDetails").then(m => ({ default: m.PropertyDetails })));
const Subscription = lazy(() => import("./pages/Subscription").then(m => ({ default: m.Subscription })));

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); localStorage.setItem("theme", dark ? "dark" : "light"); }, [dark]);
  return <div className="min-h-screen bg-cream text-ink transition-colors dark:bg-ink dark:text-white"><ScrollTop/><Header dark={dark} toggleDark={() => setDark(v => !v)}/><Suspense fallback={<div className="mx-auto min-h-[60vh] max-w-7xl animate-pulse px-5 py-14"><div className="h-5 w-28 rounded bg-ink/10"/><div className="mt-5 h-14 w-2/3 rounded bg-ink/10"/><div className="mt-10 h-72 rounded-3xl bg-ink/10"/></div>}><Routes><Route path="/" element={<Home/>}/><Route path="/explore" element={<Explore/>}/><Route path="/property/:id" element={<PropertyDetails/>}/><Route path="/dashboard" element={<ProtectedRoute roles={["host","admin"]}><Dashboard/></ProtectedRoute>}/><Route path="/dashboard/verification" element={<ProtectedRoute roles={["host","admin"]}><HostVerification/></ProtectedRoute>}/><Route path="/dashboard/subscription" element={<ProtectedRoute roles={["host","admin"]}><Subscription/></ProtectedRoute>}/><Route path="/dashboard/listings/new" element={<ProtectedRoute roles={["host","admin"]}><ListingForm/></ProtectedRoute>}/><Route path="/dashboard/listings/:id/edit" element={<ProtectedRoute roles={["host","admin"]}><ListingForm/></ProtectedRoute>}/><Route path="/favourites" element={<ProtectedRoute><Favourites/></ProtectedRoute>}/><Route path="/notifications" element={<ProtectedRoute><Notifications/></ProtectedRoute>}/><Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/><Route path="/admin" element={<ProtectedRoute roles={["admin"]}><Admin/></ProtectedRoute>}/><Route path="*" element={<Navigate to="/"/>}/></Routes></Suspense><footer className="border-t border-ink/10 px-5 py-8 text-center text-xs text-ink/45 dark:border-white/10 dark:text-white/40">© 2026 Keja. Find your place in Kenya.</footer></div>;
}
