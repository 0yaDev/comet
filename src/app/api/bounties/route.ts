import { NextResponse } from "next/server";
import { listBounties } from "@/lib/db";
import {
  marketOdds,
  marketEvUsd,
  isOpen,
  daysLeft,
  DEFAULT_WINNERS,
} from "@/lib/ev-engine";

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
};

export async function GET() {
  const NOW = new Date();
  const dbBounties = await listBounties();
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

      rows.push({
        bountyId: bounty.external_id,
        bountyTitle: bounty.title,
        bountyUrl: bounty.url ?? "",
        trackName: track.name,
        sponsor: track.sponsor ?? "",
        prizeAmount: (track.prize_amount ?? 0) as number,
        prizeAsset: (track.prize_asset ?? "usd") as string,
        prizeUsd: (track.prize_usd_value ?? 0) as number,
        winners: track.winners_count ?? DEFAULT_WINNERS,
        participants: bounty.participants ?? null,
        submissions: bounty.submissions ?? null,
        estHours: (track.est_hours ?? 0) as number,
        marketOdds: marketOdds(input),
        marketEvUsd: marketEvUsd(input),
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
      });
    }
  }

  // Filter to open bounties, sort by market EV descending
  const openRows = rows.filter((r) => r.isOpen);
  openRows.sort((a, b) => b.marketEvUsd - a.marketEvUsd);

  return NextResponse.json({ rows: openRows, generatedAt: NOW.toISOString() });
}
