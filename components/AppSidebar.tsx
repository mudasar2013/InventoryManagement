"use client";

import { BarChart3, ClipboardList, Database, Package, Settings, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";

export const primaryNav: {
  href: string;
  label: string;
  icon: LucideIcon;
  match: (path: string) => boolean;
}[] = [
  { href: "/", label: "Parts", icon: Package, match: (path) => path === "/" || path.startsWith("/parts") },
  { href: "/jobs", label: "Jobs", icon: ClipboardList, match: (path) => path.startsWith("/jobs") },
  { href: "/reports", label: "Reports", icon: BarChart3, match: (path) => path.startsWith("/reports") },
  { href: "/sources", label: "Sources", icon: Database, match: (path) => path.startsWith("/sources") },
  { href: "/settings", label: "Settings", icon: Settings, match: (path) => path.startsWith("/settings") },
];

export function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-brand text-sm font-bold tracking-wide text-white">
        HAC
      </span>
      <span className="text-sm font-semibold leading-5 text-brand">Home Appliance Care Inventory</span>
    </div>
  );
}

export function AppSidebar({ userLabel }: { userLabel: string | null }) {
  const pathname = usePathname();

  return (
    <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-stone-200 bg-white md:flex">
      <div className="px-5 py-6">
        <BrandMark />
      </div>
      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-1">
          {primaryNav.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-brand ${
                    active ? "bg-brand/10" : "hover:bg-brand/5"
                  }`}
                >
                  <Icon className="size-5 shrink-0" strokeWidth={active ? 2.4 : 2} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {userLabel ? (
        <div className="border-t border-stone-200 px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand/70">Signed in as</p>
          <p className="mt-1 truncate text-sm font-semibold text-brand">{userLabel}</p>
          <div className="mt-2">
            <SignOutButton />
          </div>
        </div>
      ) : null}
    </aside>
  );
}

export function MobileBrandBar({ userLabel }: { userLabel: string | null }) {
  return (
    <header className="no-print sticky top-0 z-20 border-b border-stone-200 bg-white px-4 py-3 md:hidden">
      <BrandMark />
      {userLabel ? (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-brand">
          <span className="truncate">Signed in as {userLabel}</span>
          <SignOutButton />
        </div>
      ) : null}
    </header>
  );
}
