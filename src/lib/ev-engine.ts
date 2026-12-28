/**
 * EV engine: pure functions, no database, no network.
 *
 * THIS FILE IS A STUB ON PURPOSE. You (the founder) implement it first, to learn
 * the core idea of the product. The tests in ev-engine.test.ts describe what each
 * function must return. Run `npm test` and make them pass one by one.
 *
 * Comet estimates two things only: the PRIZE and your ODDS of winning it.
 *
 *   effective_entries = max(submissions ?? 0, participants * SUBMIT_RATE) + SMOOTHING
 *   market_odds       = min(1, WINNERS / effective_entries)                 (no user data)
 *   market_ev_usd     = prize_usd * market_odds
 *   p_win             = min(1, (fit_score / 5) * (WINNERS / effective_entries))
 *   my_ev_usd         = p_win * prize_usd
 *
 * prize_usd counts ONLY cash and stablecoin prizes (USD, USDC, USDT). Credits, swag and
 * volatile tokens are shown in the UI but passed to this engine as 0.
 *
 * Time is not part of the math. It is the deadline: isOpen() hides finished events and
 * daysLeft() is shown and used to sort.
 *
 * Every number shown to a user is an ESTIMATE and must be labeled as one.
 */

/** Share of registered participants who actually submit. Calibrate with real outcomes. */
export const SUBMIT_RATE = 0.15;
/** Added to the entries so a tiny or empty field never divides by zero or looks free. */
export const SMOOTHING = 3;
/** Paid places when the rules do not say. */
export const DEFAULT_WINNERS = 1;

/** True when the feed has a submission count or a non-zero participant count. */
export function fieldIsKnown(
  input: Pick<EvInput, "participants" | "submissions">,
): boolean {
  if (input.submissions != null) return true;
  return (input.participants ?? 0) > 0;
}

export type EvInput = {
  /** Cash or stablecoin prize for this track, in USD. Pass 0 for credits, swag or tokens. */
  prizeUsd: number;
  /** Paid places. null/undefined means unknown, use DEFAULT_WINNERS. */
  winners?: number | null;
  participants?: number | null;
  /** null/undefined means the site does not expose it: estimate from participants. */
  submissions?: number | null;
  /** 0 to 5 from the fit scorer. null/undefined means no project yet. */
  fitScore?: number | null;
};

export type Entries = {
  entries: number;
  /** true when submissions were unknown and entries came from participants * SUBMIT_RATE. */
  estimated: boolean;
};

export function effectiveEntries(
  input: Pick<EvInput, "participants" | "submissions">,
): Entries {
  const participants = input.participants ?? 0;
  const submissions = input.submissions ?? null;
  const estimated = submissions === null;
  const base = submissions !== null ? submissions : participants * SUBMIT_RATE;
  const entries = Math.max(base, 0) + (participants === 0 && submissions === null ? 0 : SMOOTHING);
  return { entries, estimated };
}

/** Chance that a typical entrant wins a paid place, between 0 and 1. No user data. */
export function marketOdds(input: EvInput): number {
  if (!fieldIsKnown(input)) return 0;
  const winners = input.winners ?? DEFAULT_WINNERS;
  const { entries } = effectiveEntries({
    participants: input.participants,
    submissions: input.submissions,
  });
  if (entries === 0) return 0;
  return Math.min(1, winners / entries);
}

/** Prize times market odds. Used for the public ranking. */
export function marketEvUsd(input: EvInput): number {
  return input.prizeUsd * marketOdds(input);
}

/** Your chance of winning a paid place, between 0 and 1. Uses the fit score. */
export function pWin(input: EvInput): number | null {
  if (input.fitScore == null) return null;
  if (!fieldIsKnown(input)) return null;
  const winners = input.winners ?? DEFAULT_WINNERS;
  const { entries } = effectiveEntries({
    participants: input.participants,
    submissions: input.submissions,
  });
  if (entries === 0) return 0;
  return Math.min(1, (input.fitScore / 5) * (winners / entries));
}

/** Prize times your odds. */
export function myEvUsd(input: EvInput): number | null {
  const p = pWin(input);
  if (p == null) return null;
  return p * input.prizeUsd;
}

/** false once the deadline has passed. An unknown deadline counts as open. */
export function isOpen(args: { deadline: Date | null; now: Date }): boolean {
  if (args.deadline == null) return true;
  return args.now < args.deadline;
}

/** Whole days until the deadline, rounded down. null when the deadline is unknown. */
export function daysLeft(args: { deadline: Date | null; now: Date }): number | null {
  if (args.deadline == null) return null;
  const diff = args.deadline.getTime() - args.now.getTime();
  return Math.floor(diff / 86400000);
}
