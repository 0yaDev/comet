import { NextResponse } from "next/server";
import { listPublicBounties } from "@/lib/public-bounties";
import { httpsUrl } from "@/lib/safe-next";
import {
  marketOdds,
  marketEvUsd,
  isOpen,
  daysLeft,
  fieldIsKnown,
  DEFAULT_WINNERS,
} from "@/lib/ev-engine";

const CASH_ASSETS = new Set(["usd", "usdc", "stablecoin_other"]);

type TrackRow = {
  bountyId: string;
  bountyTitle: string;
  bountyUrl: string;
  trackName: string;
  sponsor: string;
  prizeAmount: number;
  prizeAsset: string;
  prizeUsd: number;
  winners: number;
  participants: number | null;
  submissions: number | null;
  estHours: number;
  marketOdds: number;
  marketEvUsd: number;
  isOpen: boolean;
  daysLeft: number | null;
  tags: string[];
  beginnerFriendly: boolean;
  studentOnly: boolean;
  minAge: number | null;
  isEstimated: boolean;
  deadline: string | null;
  eligibilityText: string | null;
  rawRulesText: string | null;
  fieldKnown: boolean;
  countsAsCash: boolean;
};

export async function GET() {
  const NOW = new Date();
  const dbBounties = await listPublicBounties();
  const rows: TrackRow[] = [];

  for (const bounty of dbBounties) {
    for (const track of bounty.tracks) {
      const input = {
        prizeUsd: (track.prize_usd_value ?? 0) as number,
        winners: track.winners_count ?? null,
        participants: bounty.participants ?? null,
        submissions: bounty.submissions ?? null,
      };

      const isEstimated = bounty.submissions == null;
      const asset = ((track.prize_asset ?? "usd") as string).toLowerCase();
      const countsAsCash = CASH_ASSETS.has(asset);
      const known = fieldIsKnown(input);
      const prizeUsd = countsAsCash ? ((track.prize_usd_value ?? 0) as number) : 0;

      rows.push({
        bountyId: bounty.external_id,
        bountyTitle: bounty.title,
        bountyUrl: httpsUrl(bounty.url),
        trackName: track.name,
        sponsor: track.sponsor ?? "",
        prizeAmount: (track.prize_amount ?? 0) as number,
        prizeAsset: (track.prize_asset ?? "usd") as string,
        prizeUsd,
        winners: track.winners_count ?? DEFAULT_WINNERS,
        participants: bounty.participants ?? null,
        submissions: bounty.submissions ?? null,
        estHours: (track.est_hours ?? 0) as number,
        marketOdds: known ? marketOdds({ ...input, prizeUsd }) : 0,
        marketEvUsd: known ? marketEvUsd({ ...input, prizeUsd }) : 0,
        isOpen: isOpen({
          deadline: bounty.deadline ? new Date(bounty.deadline) : null,
          now: NOW,
        }),
        daysLeft: daysLeft({
          deadline: bounty.deadline ? new Date(bounty.deadline) : null,
          now: NOW,
        }),
        tags: bounty.tags,
        beginnerFriendly: bounty.beginner_friendly ?? false,
        studentOnly: bounty.student_only ?? false,
        minAge: bounty.min_age,
        isEstimated,
        deadline: bounty.deadline ?? null,
        eligibilityText: bounty.eligibility_text ?? null,
        rawRulesText: bounty.raw_rules_text ?? null,
        fieldKnown: known,
        countsAsCash,
      });
    }
  }

  // Filter to open bounties with a real future deadline.
  // A null or past deadline means the event is not a valid, enterable bounty.
  const openRows = rows.filter(
    (r) =>
      r.isOpen &&
      r.deadline != null &&
      new Date(r.deadline).getTime() > NOW.getTime(),
  );
  openRows.sort((a, b) => {
    if (a.fieldKnown !== b.fieldKnown) return a.fieldKnown ? -1 : 1;
    return b.marketEvUsd - a.marketEvUsd;
  });

  return NextResponse.json({ rows: openRows, generatedAt: NOW.toISOString() });
}
