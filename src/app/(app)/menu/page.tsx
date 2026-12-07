import { getBusinessContext } from "@/lib/business";
import type { MenuItem, Vendor } from "@/lib/types";
import { MenuClient } from "./MenuClient";
import { withLiveStock } from "@/lib/stock";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const { supabase, businessId } = await getBusinessContext();

  const [{ data }, { data: shelfLife }, { data: vendors }] = await Promise.all([
    supabase.from("menu_items").select("*").eq("business_id", businessId).order("name"),
    supabase
      .from("shelf_life")
      .select("item, qty, expires_at, delivery_date, payment_type")
      .eq("business_id", businessId),
    supabase.from("vendors").select("*").eq("business_id", businessId).order("name"),
  ]);

  const liveItems = withLiveStock((data ?? []) as MenuItem[], shelfLife ?? []);

  // So the Menu tab's "Reset to 0" can show exactly which batches it's about
  // to wipe before staff confirm — see MenuRow in MenuClient.tsx. Keyed by
  // lowercased item name to match how shelf_life rows are matched elsewhere
  // (adjust_menu_stock, withLiveStock, etc. are all name-based, not FK-based).
  // payment_type is included because resetItemBatches doesn't distinguish
  // Consignment from Upfront either — a single "Reset to 0" can wipe both.
  const batchesByItem: Record<
    string,
    { qty: number; expires_at: string; delivery_date: string | null; payment_type: string | null }[]
  > = {};
  for (const b of shelfLife ?? []) {
    const key = (b.item as string).trim().toLowerCase();
    (batchesByItem[key] ??= []).push({
      qty: b.qty as number,
      expires_at: b.expires_at as string,
      delivery_date: b.delivery_date as string | null,
      payment_type: b.payment_type as string | null,
    });
  }

  return (
    <MenuClient items={liveItems} vendors={(vendors ?? []) as Vendor[]} batchesByItem={batchesByItem} />
  );
}
