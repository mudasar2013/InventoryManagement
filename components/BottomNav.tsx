"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { primaryNav } from "@/components/AppSidebar";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white md:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-lg items-stretch">
        {primaryNav.map((tab) => {
          const active = tab.match(pathname);
          const Icon = tab.icon;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  active ? "text-brand" : "text-brand/55"
                }`}
              >
                {active ? <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-brand" /> : null}
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
