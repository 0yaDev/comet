import { createHash } from "crypto";
import { createServiceClient } from "@/lib/supabase/service";

export type ClaimResult = "claimed" | "used" | "busy" | "unavailable";

const RECEIPT_NAMESPACE = "b3f1a2c4-5d6e-4f70-8a9b-1c2d3e4f5a6b";

function getSupabase() {
  try {
    return createServiceClient();
  } catch {
    return null;
  }
}

function receiptId(txHash: string): string {
  const digest = createHash("sha256").update(RECEIPT_NAMESPACE + txHash).digest();
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = digest.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function isReceiptsUnavailable(error: { code?: string; message?: string } | null): boolean {
  if (error?.code === "PGRST205" || /schema cache/i.test(error?.message ?? "")) return true;
  const code = error?.code ?? "";
  const message = error?.message ?? "";
  return code === "42501" || /permission denied/i.test(message) || /grant/i.test(message);
}

function isDuplicate(error: { code?: string; message?: string } | null): boolean {
  return error?.code === "23505" || /duplicate key/i.test(error?.message ?? "");
}

export async function claimReceipt(hash: string): Promise<ClaimResult> {
  const supabase = getSupabase();
  if (!supabase) return "claimed";

  const { error } = await supabase
    .from("analysis_receipts")
    .insert({ tx_hash: hash, status: "pending" });

  if (!error) return "claimed";

  if (isReceiptsUnavailable(error)) {
    const { error: fallbackError } = await supabase.from("mutations").insert({
      id: receiptId(hash),
      original_md: hash,
      mutated_md: "comet-analysis-receipt",
    });
    if (!fallbackError) return "claimed";
    if (isDuplicate(fallbackError)) return "used";
    return "unavailable";
  }

  const { data } = await supabase
    .from("analysis_receipts")
    .select("status")
    .eq("tx_hash", hash)
    .single();

  if (data?.status === "done") return "used";
  if (data?.status === "pending") return "busy";
  return "unavailable";
}

export async function completeReceipt(hash: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const { error } = await supabase
    .from("analysis_receipts")
    .update({ status: "done" })
    .eq("tx_hash", hash)
    .eq("status", "pending");

  if (!error) return;

  if (isReceiptsUnavailable(error)) {
    await supabase
      .from("mutations")
      .update({ mutated_md: "comet-analysis-receipt-done" })
      .eq("id", receiptId(hash));
    return;
  }

  throw error;
}

export async function releaseReceipt(hash: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    const { error } = await supabase
      .from("analysis_receipts")
      .delete()
      .eq("tx_hash", hash)
      .eq("status", "pending");

    if (!error) return;

    if (isReceiptsUnavailable(error)) {
      await supabase.from("mutations").delete().eq("id", receiptId(hash));
    }
  } catch {
    // best-effort cleanup
  }
}
