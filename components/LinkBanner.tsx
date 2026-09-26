"use client";

import { Link2 } from "lucide-react";
import { useInventory } from "./InventoryProvider";

export function LinkBanner() {
  const { lastLinkMessage } = useInventory();
  if (!lastLinkMessage) return null;

  return (
    <p
      role="status"
      className="rounded-2xl border border-brand/25 bg-white px-3.5 py-3 text-sm leading-5 text-stone-800 shadow-sm"
    >
      <span className="inline-flex items-start gap-2">
        <Link2 className="mt-0.5 size-4 shrink-0 text-brand" />
        {lastLinkMessage}
      </span>
    </p>
  );
}
