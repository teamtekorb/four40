"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  leads: <path d="M16 11a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0M12 7a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" />,
  mail: <path d="M3 6h18v12H3zM3 6l9 7 9-7" />,
  team: <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6M2 20a7 7 0 0 1 14 0m2-6a5 5 0 0 1 4 6" />,
  me: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0" />,
  globe: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.5 9h17M3.5 15h17M12 3c3.5 4 3.5 14 0 18M12 3c-3.5 4-3.5 14 0 18" />,
  gear: <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" />,
};

export function Nav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = [
    { href: "/dashboard", label: "Dashboard", icon: "home" },
    { href: "/leads", label: "Leads", icon: "leads" },
    { href: "/templates", label: "Emails", icon: "mail" },
    ...(isAdmin ? [{ href: "/team", label: "Team", icon: "team" }] : []),
    ...(isAdmin ? [{ href: "/website", label: "Website", icon: "globe", desktopOnly: true }] : []),
    ...(isAdmin ? [{ href: "/settings", label: "Settings", icon: "gear", desktopOnly: true }] : []),
    { href: "/me", label: "Me", icon: "me" },
  ];
  const active = (href: string) => path === href || path.startsWith(href + "/");
  const icon = (k: string) => (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[k]}
    </svg>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2">
          <img src="/icons/icon-192.png" alt="" className="h-8 w-8 rounded-md" />
          <span className="font-semibold">Four40 Export</span>
        </div>
        <nav className="space-y-1">
          {items.map((i) => (
            <Link key={i.href} href={i.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${active(i.href) ? "bg-brand-50 font-medium text-brand-700" : "text-slate-600 hover:bg-slate-50"}`}>
              {icon(i.icon)} {i.label}
            </Link>
          ))}
        </nav>
      </aside>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {items.filter((i) => !("desktopOnly" in i)).map((i) => (
          <Link key={i.href} href={i.href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${active(i.href) ? "text-brand-700" : "text-slate-500"}`}>
            {icon(i.icon)} {i.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
