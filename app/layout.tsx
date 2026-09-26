import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getServerSession } from "next-auth/next";
import { AlertTriangle } from "lucide-react";
import { AppSidebar, MobileBrandBar } from "@/components/AppSidebar";
import { BottomNav } from "@/components/BottomNav";
import { InventoryProvider } from "@/components/InventoryProvider";
import { authOptions } from "@/lib/auth/options";
import { loadInventory } from "@/lib/getInventory";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Home Appliance Care Inventory",
    template: "%s · Home Appliance Care Inventory",
  },
  description:
    "Look up appliance parts, bin locations, and stock levels for open service jobs.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#30A6A6",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const session = await getServerSession(authOptions);
  const { parts, jobs, jobParts, warnings, sourceStatuses, tags } = await loadInventory(
    session?.accessToken,
  );
  const userLabel = session?.user
    ? (session.user.name ?? session.user.email ?? null)
    : null;

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background font-sans text-foreground">
        <InventoryProvider
          initialParts={parts}
          initialJobs={jobs}
          initialJobParts={jobParts}
          initialSourceStatuses={sourceStatuses}
          initialTags={tags}
        >
          <div className="flex min-h-screen w-full">
            <AppSidebar userLabel={userLabel} />
            <div className="flex min-w-0 flex-1 flex-col">
              <MobileBrandBar userLabel={userLabel} />
              <div
                id="app-shell"
                className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-24 pt-6 sm:px-6 md:px-8 md:pb-10 md:pt-8"
              >
                {session?.error === "RefreshAccessTokenError" ? (
                  <p className="no-print mb-3 inline-flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm leading-5 text-rose-900">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    Your Microsoft sign-in expired. Sign out and back in to
                    restore SharePoint inventory.
                  </p>
                ) : null}
                {warnings.map((warning) => (
                  <p
                    key={warning}
                    className="no-print mb-3 inline-flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-950"
                  >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    {warning}
                  </p>
                ))}
                {children}
              </div>
            </div>
          </div>
          <BottomNav />
        </InventoryProvider>
      </body>
    </html>
  );
}
