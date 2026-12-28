import { createServiceClient } from "@/lib/supabase/service";

function getSupabase() {
  try {
    return createServiceClient();
  } catch {
    return null;
  }
}

export async function claimReceipt(hash: string): Promise<"claimed" | "used" | "busy"> {
  const supabase = getSupabase();
  if (!supabase) return "claimed"; // fallback: allow in dev without Supabase

  const { error } = await supabase
    .from("analysis_receipts")
    .insert({ tx_hash: hash, status: "pending" });

  if (error) {
    // Conflict means it already exists; check status
    const { data } = await supabase
      .from("analysis_receipts")
      .select("status")
      .eq("tx_hash", hash)
      .single();
    if (data?.status === "done") return "used";
    if (data?.status === "pending") return "busy";
    return "used"; // unknown state, treat as used
  }
  return "claimed";
}

export async function completeReceipt(hash: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase
    .from("analysis_receipts")
    .update({ status: "done" })
    .eq("tx_hash", hash)
    .eq("status", "pending");
}

export async function releaseReceipt(hash: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase
    .from("analysis_receipts")
    .delete()
    .eq("tx_hash", hash)
    .eq("status", "pending");
}
