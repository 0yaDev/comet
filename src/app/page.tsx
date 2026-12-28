"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { payForAnalysis } from "@/lib/pay-for-analysis";
import { Comet } from "@/components/mascot/Comet";
import { FAQChat } from "@/components/terminal/FAQChat";
import { StellarConnect } from "@/components/wallet/StellarConnect";

const supabase = createBrowserSupabase();

type BountyRow = {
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

type AnalysisData = {
  bountyId: string;
  bountyTitle: string;
  fitScore: number | null;
  reason: string;
  estimatedCreditsUsd: number;
  estimatedBuildTimeHours: number | null;
  inputTokens: number;
  outputTokens: number;
  txHash: string;
  error?: string;
};

type Tab = "board" | "today" | "quest" | "analyze";
type SortBy = "ev" | "prize" | "days";
type FilterBy = "all" | "cash" | "beginner" | "stellar";

const QUEST_STEPS = [
  "Read the rules and check eligibility",
  "Paste CLAUDE.md and run 5-XLM fit check",
  "Cut scope to one working Soroban / Stellar slice",
  "Record a 2-minute demo video",
  "Submit 24h before deadline",
];

export default function Home() {
  const [bounties, setBounties] = useState<BountyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("board");
  const [sortBy, setSortBy] = useState<SortBy>("ev");
  const [filterBy, setFilterBy] = useState<FilterBy>("all");
  const [todayIdx, setTodayIdx] = useState(0);

  // Mascot & Quest XP
  const [xp, setXp] = useState(0);
  const [speech, setSpeech] = useState("Hi! Pick a Stellar bounty or paste your CLAUDE.md to score it.");
  const [questBounty, setQuestBounty] = useState<BountyRow | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<boolean[]>(QUEST_STEPS.map(() => false));
  const [skippedOnce, setSkippedOnce] = useState(false);

  // Analyzer & Modal
  const [claudeMd, setClaudeMd] = useState("");
  const [bountyId, setBountyId] = useState("");
  const [modalBounty, setModalBounty] = useState<BountyRow | null>(null);
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeReady, setAnalyzeReady] = useState(false);
  const [treasury, setTreasury] = useState<string | null>(null);

  // Auth & Projects
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function fetchBounties() {
      setLoading(true);
      try {
        const res = await fetch("/api/bounties", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) setBounties(data.rows ?? []);
      } catch {
        if (!cancelled) setBounties([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchBounties();
    fetch("/api/analyze")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setAnalyzeReady(Boolean(data.ready));
        setTreasury(typeof data.treasury === "string" ? data.treasury : null);
      })
      .catch(() => {
        if (!cancelled) setAnalyzeReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function checkAuth() {
      if (!supabase) {
        if (!cancelled) setUser(null);
        return;
      }
      let u: { id: string; email?: string } | null = null;
      try {
        const { data } = await supabase.auth.getUser();
        u = data.user;
      } catch {
        if (!cancelled) setUser(null);
        return;
      }
      if (cancelled) return;
      if (u) {
        setUser({ id: u.id, email: u.email ?? undefined });
        try {
          const res = await fetch("/api/projects");
          const data = await res.json();
          if (!cancelled && data.projects) setProjects(data.projects);
        } catch {
          // ignore
        }
      } else {
        setUser(null);
      }
    }
    checkAuth();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser({ id: session.user.id, email: session.user.email ?? undefined });
      } else {
        setUser(null);
        setProjects([]);
      }
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const handleSaveProject = useCallback(async () => {
    if (!claudeMd.trim() || !user) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: selectedProject || `Project ${new Date().toLocaleDateString()}`,
          claudeMd,
          stackTags: [],
        }),
      });
      const data = await res.json();
      if (data.project) {
        setSaveMsg(`Saved: ${data.project.name}`);
        const listRes = await fetch("/api/projects");
        const listData = await listRes.json();
        if (listData.projects) setProjects(listData.projects);
      } else if (data.error) {
        setSaveMsg(`Error: ${data.error}`);
      }
    } catch {
      setSaveMsg("Save failed");
    } finally {
      setSaving(false);
    }
  }, [claudeMd, user, selectedProject]);

  const handleAnalyze = useCallback(async () => {
    if (!claudeMd.trim() || !bountyId.trim()) return;
    setAnalyzing(true);
    setAnalysisData(null);
    setErrorMsg(null);
    setSpeech("Waiting for Freighter signature on Stellar Testnet…");
    try {
      if (!analyzeReady || !treasury) {
        setErrorMsg("Analysis is off until a testnet treasury address and an Anthropic key are set.");
        return;
      }
      const txHash = await payForAnalysis({ treasury, bountyId, claudeMd });
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claudeMd, bountyId, txHash }),
      });
      const data = (await res.json()) as AnalysisData;
      if (!res.ok || data.error) {
        setErrorMsg(data.error || "Analysis failed.");
        setSpeech("Analysis hit a snag — check the error below.");
      } else {
        setAnalysisData(data);
        setXp((prev) => prev + 15);
        setSpeech(`Scored! Fit ${data.fitScore ?? "—"}/5 (+15 XP).`);
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Analysis failed.");
      setSpeech("Payment or analysis cancelled.");
    } finally {
      setAnalyzing(false);
    }
  }, [claudeMd, bountyId, analyzeReady, treasury]);

  const startQuest = (b: BountyRow) => {
    setQuestBounty(b);
    setCheckedSteps(QUEST_STEPS.map(() => false));
    setSkippedOnce(false);
    setModalBounty(null);
    setTab("quest");
    setSpeech(`Quest accepted: ${b.bountyTitle}. Check the rules first!`);
  };

  const openAnalyze = (id: string) => {
    setBountyId(id);
    setModalBounty(null);
    setTab("analyze");
    setSpeech("Ready to score your CLAUDE.md (5 testnet XLM).");
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) => {
      const next = [...prev];
      const wasChecked = next[idx];
      next[idx] = !wasChecked;
      setXp((x) => Math.max(0, x + (wasChecked ? -10 : 10)));
      const doneCount = next.filter(Boolean).length;
      setSpeech(`${doneCount} of ${QUEST_STEPS.length} steps done!`);
      return next;
    });
  };

  const level = Math.floor(xp / 50) + 1;
  const maxPrize = Math.max(1, ...bounties.map((b) => b.prizeUsd || b.prizeAmount || 0));

  const filteredBounties = bounties
    .filter((b) => {
      if (filterBy === "cash") return b.countsAsCash;
      if (filterBy === "beginner") return b.beginnerFriendly;
      if (filterBy === "stellar") return b.tags.some((t) => t.toLowerCase().includes("stellar"));
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "ev") return b.marketEvUsd - a.marketEvUsd;
      if (sortBy === "prize") return (b.prizeUsd || b.prizeAmount) - (a.prizeUsd || a.prizeAmount);
      return (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999);
    });

  const rankedToday = [...bounties].sort((a, b) => b.marketEvUsd - a.marketEvUsd);
  const todayPick = rankedToday.length > 0 ? rankedToday[todayIdx % rankedToday.length] : null;

  if (loading) {
    return (
      <main className="max-w-[720px] mx-auto px-4 pt-6 pb-28 bg-bg text-ink min-h-screen">
        <div className="bg-card border-2 border-pop rounded-card shadow-card p-5 flex items-center gap-4">
          <div className="rounded-full shadow-[0_0_18px_rgba(91,61,245,0.35),0_0_28px_rgba(93,228,199,0.45)]">
            <Comet size={56} speech="Scanning Stellar bounties…" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Comet</h1>
            <p className="text-dim text-sm">Loading live Stellar bounties…</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[720px] mx-auto px-4 pt-4 pb-28 bg-bg text-ink min-h-screen">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="font-bold text-lg tracking-tight">Comet</span>
          <span className="text-[11px] font-bold bg-lime text-ink border-2 border-ink px-2.5 py-0.5 rounded-full">
            Stellar Testnet
          </span>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2 bg-card border-2 border-pop rounded-full px-3 py-1 text-xs">
              <span className="truncate max-w-[140px]">{user.email}</span>
              <button
                onClick={async () => {
                  await supabase?.auth.signOut();
                  setUser(null);
                  setProjects([]);
                }}
                className="font-bold text-pop hover:underline"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="bg-card border-2 border-pop rounded-full px-3.5 py-1 text-xs font-bold hover:bg-lime transition-colors"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Mascot + Speech Bubble + XP Bar */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-none rounded-full shadow-[0_0_18px_rgba(91,61,245,0.35),0_0_28px_rgba(93,228,199,0.45)]">
          <Comet size={58} speech={speech} />
          <FAQChat speech={speech} />
        </div>
        <div className="flex-1 bg-card border-2 border-pop rounded-[18px_18px_18px_4px] px-3.5 py-2.5 shadow-[3px_3px_0_#1d1752]">
          <p className="text-sm font-medium leading-snug" aria-live="polite">
            {speech}
          </p>
          <div className="mt-1.5">
            <div className="flex justify-between text-[11px] text-dim mb-1">
              <span>Level {level} · {xp} XP</span>
              <span>{xp % 50}/50</span>
            </div>
            <div className="h-2 bg-bg rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(4, ((xp % 50) / 50) * 100)}%`,
                  background: "linear-gradient(90deg, #5b3df5, #5de4c7)",
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* BOARD TAB */}
      {tab === "board" && (
        <section>
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <b className="text-sm">Sort:</b>
            {(
              [
                ["ev", "Highest EV"],
                ["prize", "Biggest prize"],
                ["days", "Closing soon"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setSortBy(k)}
                className={`px-3.5 py-1.5 rounded-full border-2 border-pop text-xs font-bold transition-colors ${
                  sortBy === k ? "bg-pop text-white" : "bg-card text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-3">
            <b className="text-sm">Show:</b>
            {(
              [
                ["all", "All"],
                ["cash", "Paid in USD/USDC"],
                ["stellar", "Stellar"],
                ["beginner", "Beginner"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setFilterBy(k)}
                className={`px-3.5 py-1.5 rounded-full border-2 border-pop text-xs font-bold transition-colors ${
                  filterBy === k ? "bg-pop text-white" : "bg-card text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="text-xs text-dim mb-3">
            Live Stellar bounties. EV = prize × odds. Only USD/USDC/USDT count in EV.
          </p>

          {filteredBounties.length === 0 ? (
            <div className="bg-card border-2 border-pop rounded-card shadow-card p-6 text-center text-dim text-sm">
              No matching open bounties.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBounties.map((b) => {
                const prizeVal = b.prizeUsd || b.prizeAmount || 0;
                const barPct = Math.max(6, Math.min(100, (prizeVal / maxPrize) * 100));
                return (
                  <div
                    key={`${b.bountyId}-${b.trackName}`}
                    className="bg-card border-2 border-pop rounded-card shadow-card p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <a
                          href={b.bountyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-base hover:underline text-ink"
                        >
                          {b.bountyTitle}
                        </a>
                        <div className="text-xs text-dim">{b.trackName}</div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold border-[1.5px] ${
                          b.daysLeft != null && b.daysLeft <= 7
                            ? "bg-pink border-ink text-ink"
                            : "bg-card border-pop text-ink"
                        }`}
                      >
                        {b.daysLeft == null ? "Open" : `${b.daysLeft}d left`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="text-[22px] font-bold font-mono">
                        {b.countsAsCash
                          ? `$${b.prizeUsd.toLocaleString()}`
                          : `${b.prizeAmount.toLocaleString()} ${b.prizeAsset.toUpperCase()}`}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          b.countsAsCash
                            ? "bg-lime text-ink"
                            : "bg-card border-[1.5px] border-pop text-ink"
                        }`}
                      >
                        {b.prizeAsset.toUpperCase()}
                      </span>
                      {b.tags.slice(0, 3).map((t) => (
                        <span
                          key={t}
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold border-[1.5px] border-pop bg-card text-ink"
                        >
                          {t}
                        </span>
                      ))}
                    </div>

                    {/* Gradient degrading progress bar */}
                    <div className="h-2 bg-bg rounded-full mt-2.5 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${barPct}%`,
                          background: "linear-gradient(90deg, #5b3df5, #5de4c7)",
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                      <span className="text-xs text-dim">
                        {b.fieldKnown && b.countsAsCash
                          ? `EV $${b.marketEvUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })} · ${(b.marketOdds * 100).toFixed(1)}% odds · ~${b.estHours}h`
                          : `~${b.estHours}h · ${b.isEstimated ? "est. submissions" : "open"}`}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setModalBounty(b)}
                          className="px-3 py-1 rounded-full border-2 border-pop bg-card text-ink text-xs font-bold hover:bg-bg"
                        >
                          Details
                        </button>
                        <button
                          onClick={() => openAnalyze(b.bountyId)}
                          className="px-3 py-1 rounded-full border-2 border-pop bg-card text-ink text-xs font-bold hover:bg-lime"
                        >
                          Score
                        </button>
                        <button
                          onClick={() => startQuest(b)}
                          className="px-3.5 py-1 rounded-full border-2 border-pop bg-pop text-white text-xs font-bold hover:opacity-90"
                        >
                          Start quest
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TODAY TAB */}
      {tab === "today" && (
        <section className="space-y-3">
          {todayPick ? (
            <div className="bg-card border-2 border-pop rounded-card shadow-card p-5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border-[1.5px] ${
                    todayPick.daysLeft != null && todayPick.daysLeft <= 7
                      ? "bg-pink border-ink"
                      : "bg-card border-pop"
                  }`}
                >
                  {todayPick.daysLeft == null ? "Open" : `${todayPick.daysLeft}d left`}
                </span>
                {todayPick.countsAsCash && todayPick.fieldKnown && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-lime text-ink">
                    EV ${todayPick.marketEvUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold mt-2">{todayPick.bountyTitle}</h2>
              <p className="text-xs text-dim mt-0.5">
                {todayPick.trackName} · ~{todayPick.estHours} hours ·{" "}
                {todayPick.fieldKnown ? `${(todayPick.marketOdds * 100).toFixed(1)}% odds` : "open"}
              </p>
              <p className="text-sm mt-3">
                <b>
                  {todayPick.countsAsCash
                    ? `$${todayPick.prizeUsd.toLocaleString()}`
                    : `${todayPick.prizeAmount.toLocaleString()} ${todayPick.prizeAsset.toUpperCase()}`}
                </b>{" "}
                pool. Top ranked Stellar target for your time.
              </p>
              <div className="flex flex-wrap gap-2 mt-4">
                <button
                  onClick={() => startQuest(todayPick)}
                  className="px-4 py-2 rounded-full border-2 border-pop bg-pop text-white text-xs font-bold"
                >
                  Start this quest
                </button>
                <button
                  onClick={() => openAnalyze(todayPick.bountyId)}
                  className="px-4 py-2 rounded-full border-2 border-ink bg-lime text-ink text-xs font-bold"
                >
                  Score CLAUDE.md
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-card border-2 border-pop rounded-card shadow-card p-5 text-sm text-dim">
              No open bounties right now.
            </div>
          )}
          <button
            onClick={() => setTodayIdx((i) => i + 1)}
            className="px-4 py-2 rounded-full border-2 border-pop bg-card text-ink text-xs font-bold"
          >
            Show another pick
          </button>
        </section>
      )}

      {/* MY QUEST TAB */}
      {tab === "quest" && (
        <section>
          <div className="bg-card border-2 border-pop rounded-card shadow-card p-5">
            <h2 className="text-xl font-bold">
              {questBounty ? questBounty.bountyTitle : "No quest yet"}
            </h2>
            <p className="text-xs text-dim mt-0.5 mb-3">
              {questBounty
                ? `${questBounty.trackName} · Each step checked earns +10 XP.`
                : "Start a quest from the Board or Today tab."}
            </p>

            {questBounty && (
              <>
                <div className="divide-y divide-bg">
                  {QUEST_STEPS.map((step, i) => (
                    <label
                      key={step}
                      className="flex items-center gap-2.5 py-2.5 text-sm cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checkedSteps[i]}
                        onChange={() => toggleStep(i)}
                        className="w-4 h-4 accent-pop"
                      />
                      <span className={checkedSteps[i] ? "line-through text-dim" : ""}>
                        {step}
                      </span>
                    </label>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 mt-4">
                  {!skippedOnce && (
                    <button
                      onClick={() => {
                        setSkippedOnce(true);
                        setXp((x) => x + 5);
                        setSpeech("Smart skip! Saving time on low-EV bounties is a win (+5 XP).");
                      }}
                      className="px-3.5 py-1.5 rounded-full border-2 border-pop bg-card text-ink text-xs font-bold"
                    >
                      Smart skip: not worth my time (+5 XP)
                    </button>
                  )}
                  <button
                    onClick={() => openAnalyze(questBounty.bountyId)}
                    className="px-4 py-1.5 rounded-full border-2 border-pop bg-pop text-white text-xs font-bold"
                  >
                    Score my CLAUDE.md →
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* ANALYZE TAB */}
      {tab === "analyze" && (
        <section className="space-y-4">
          <div className="bg-card border-2 border-pop rounded-card shadow-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold">Analyze Your CLAUDE.md</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-lime text-ink">
                5 Testnet XLM
              </span>
            </div>
            <p className="text-xs text-dim">
              Paste your CLAUDE.md to get a 0–5 fit score, AI credit cost, and build-time estimate.
            </p>

            <select
              value={bountyId}
              onChange={(e) => setBountyId(e.target.value)}
              className="w-full bg-bg border-2 border-pop rounded-2xl px-3 py-2 text-sm font-medium"
            >
              <option value="">Choose a Stellar bounty…</option>
              {bounties.map((b) => (
                <option key={`${b.bountyId}-${b.trackName}`} value={b.bountyId}>
                  {b.bountyTitle} — {b.trackName}
                </option>
              ))}
            </select>

            <textarea
              className="w-full min-h-[180px] bg-bg border-2 border-pop rounded-2xl px-3.5 py-2.5 font-mono text-xs"
              placeholder="Paste your CLAUDE.md here…"
              value={claudeMd}
              onChange={(e) => setClaudeMd(e.target.value)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-dim">
                Paid via Freighter on Stellar Testnet. Single-use receipt.
              </span>
              <button
                onClick={handleAnalyze}
                disabled={analyzing || !analyzeReady || !claudeMd.trim() || !bountyId.trim()}
                className="px-5 py-2 rounded-full border-2 border-pop bg-pop text-white text-xs font-bold disabled:opacity-50"
              >
                {analyzing
                  ? "Waiting for Freighter…"
                  : analyzeReady
                    ? "Pay 5 Testnet XLM & Score"
                    : "Analysis is off"}
              </button>
            </div>

            {user && (
              <div className="pt-3 border-t border-bg flex flex-wrap items-center gap-2">
                <select
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  className="bg-bg border-2 border-pop rounded-full px-3 py-1.5 text-xs"
                >
                  <option value="">New project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleSaveProject}
                  disabled={saving || !claudeMd.trim()}
                  className="px-3.5 py-1.5 rounded-full border-2 border-ink bg-lime text-ink text-xs font-bold disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save Project"}
                </button>
                {saveMsg && <span className="text-xs text-dim">{saveMsg}</span>}
              </div>
            )}

            {errorMsg && (
              <div className="bg-pink/30 border-2 border-ink rounded-2xl p-3 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            {analysisData && (
              <div className="bg-bg border-2 border-pop rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b className="text-base">{analysisData.bountyTitle}</b>
                  <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-lime text-ink">
                    Fit Score: {analysisData.fitScore ?? "—"}/5
                  </span>
                </div>
                <p className="text-sm">{analysisData.reason}</p>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-card border border-pop font-mono">
                    AI Credits: ${analysisData.estimatedCreditsUsd.toFixed(4)}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-card border border-pop font-mono">
                    Est. Build:{" "}
                    {analysisData.estimatedBuildTimeHours != null
                      ? `${analysisData.estimatedBuildTimeHours}h`
                      : "—"}
                  </span>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${analysisData.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-full bg-card border border-pop font-mono text-pop hover:underline"
                  >
                    Receipt {analysisData.txHash.slice(0, 10)}… ↗
                  </a>
                </div>
              </div>
            )}
          </div>

          <StellarConnect />
        </section>
      )}

      {/* Bottom Fixed Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex justify-center gap-2 p-2.5 bg-card border-t-2 border-pop">
        {(
          [
            ["board", "Board"],
            ["today", "Today"],
            ["quest", "My quest"],
            ["analyze", "Analyze"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            aria-current={tab === k ? "true" : undefined}
            className={`px-4 py-1.5 rounded-full border-2 border-pop text-xs font-bold transition-colors ${
              tab === k ? "bg-lime text-ink border-ink" : "bg-card text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Details Modal */}
      {modalBounty && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4"
          onClick={() => setModalBounty(null)}
        >
          <div
            className="bg-card border-2 border-pop rounded-card shadow-card text-ink w-full max-w-xl max-h-[90vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold">{modalBounty.bountyTitle}</h2>
                <div className="flex flex-wrap gap-2 mt-2">
                  {modalBounty.bountyUrl && (
                    <a
                      href={modalBounty.bountyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-1 rounded-full border-2 border-pop bg-pop text-white text-xs font-bold"
                    >
                      Open Bounty ↗
                    </a>
                  )}
                  <button
                    onClick={() => openAnalyze(modalBounty.bountyId)}
                    className="px-3.5 py-1 rounded-full border-2 border-ink bg-lime text-ink text-xs font-bold"
                  >
                    Score CLAUDE.md
                  </button>
                </div>
              </div>
              <button
                onClick={() => setModalBounty(null)}
                className="text-xl font-bold px-2 py-0.5 rounded-lg hover:bg-bg"
                aria-label="Close details"
              >
                &times;
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm mb-4">
              <div>
                <p className="text-[11px] uppercase text-dim">Track</p>
                <p className="font-medium">{modalBounty.trackName}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-dim">Sponsor</p>
                <p className="font-medium">{modalBounty.sponsor || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-dim">Prize</p>
                <p className="font-mono">
                  {modalBounty.countsAsCash
                    ? `$${modalBounty.prizeUsd.toLocaleString()}`
                    : `${modalBounty.prizeAmount.toLocaleString()} ${modalBounty.prizeAsset.toUpperCase()}`}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-dim">Days left</p>
                <p className="font-mono">{modalBounty.daysLeft ?? "Open"}</p>
              </div>
            </div>

            <p className="text-[11px] uppercase text-dim mb-1">Eligibility</p>
            <p className="text-xs text-dim mb-3">{modalBounty.eligibilityText || "—"}</p>

            <p className="text-[11px] uppercase text-dim mb-1">Rules</p>
            <pre className="bg-bg border-2 border-pop rounded-2xl p-3 text-xs text-dim overflow-auto max-h-[200px] whitespace-pre-wrap font-mono">
              {modalBounty.rawRulesText || "—"}
            </pre>
          </div>
        </div>
      )}
    </main>
  );
}
