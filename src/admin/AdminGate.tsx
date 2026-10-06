import { useEffect, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { api } from "../lib/data";
import AdminLogin from "./AdminLogin";
import AdminDashboard from "./AdminDashboard";

/** /admin — keeps search engines out and swaps between login and dashboard. */
export default function AdminGate() {
  const [checking, setChecking] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    // noindex: hide the admin space from search engines
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
    }
    meta.content = "noindex, nofollow";
    const prevTitle = document.title;
    document.title = "Admin · Dreamlight";

    // Set Admin Manifest for PWA installation
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const prevManifest = manifestLink?.getAttribute("href") || "/manifest.webmanifest";
    if (manifestLink) {
      manifestLink.setAttribute("href", "/admin-manifest.webmanifest");
    }

    let alive = true;
    api
      .getSession()
      .then((s) => alive && setLoggedIn(s.loggedIn))
      .finally(() => alive && setChecking(false));

    const unsub = api.subscribeAuth((s) => setLoggedIn(s.loggedIn));
    return () => {
      alive = false;
      unsub();
      meta!.content = "index, follow";
      document.title = prevTitle;
      if (manifestLink) {
        manifestLink.setAttribute("href", prevManifest);
      }
    };
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <Loader2 className="animate-spin text-amber-700" />
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div>
        <div className="flex items-center justify-center gap-2 bg-stone-100 pb-0 pt-8 text-xs uppercase tracking-widest text-stone-400">
          <Lock size={12} /> Admin area · noindex
        </div>
        <AdminLogin onSuccess={() => setLoggedIn(true)} />
      </div>
    );
  }

  return <AdminDashboard onLogout={() => setLoggedIn(false)} />;
}
