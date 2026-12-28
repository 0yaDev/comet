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

export default function Home() {
  const [bounties, setBounties] = useState<BountyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [claudeMd, setClaudeMd] = useState("");
  const [bountyId, setBountyId] = useState<string>("");
  const [modalBounty, setModalBounty] = useState<BountyRow | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [analyzeReady, setAnalyzeReady] = useState(false);
  const [treasury, setTreasury] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function fetchBounties() {
      setLoading(true);
      try {
        const res = await fetch("/api/bounties", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) setBounties(data.rows ?? []);
      } catch (e) {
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
          if (!cancelled && data.projects) {
            setProjects(data.projects);
          }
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
    } catch (e) {
      setSaveMsg("Save failed");
    } finally {
      setSaving(false);
    }
  }, [claudeMd, user, selectedProject]);

  const handleAnalyze = useCallback(async () => {
    if (!claudeMd.trim() || !bountyId.trim()) return;
    setAnalyzing(true);
    setResult(null);
    try {
      if (!analyzeReady || !treasury) {
        setResult("Analysis is off until a testnet treasury address and an Anthropic key are set.");
        return;
      }
      const txHash = await payForAnalysis({ treasury, bountyId, claudeMd });
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claudeMd, bountyId, txHash }),
      });
      const data = await res.json();
      setResult(JSON.stringify(data, null, 2));
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  }, [claudeMd, bountyId, analyzeReady, treasury]);

  if (loading) {
    return (
      <main className="max-w-3xl mx-auto p-6 bg-bg text-ink min-h-screen">
        <h1 className="text-3xl font-bold">Comet</h1>
        <p className="text-dim">Loading bounty feed…</p>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto p-6 bg-bg text-ink min-h-screen">
      <header className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Comet size={56} speech="Drop your CLAUDE.md to get started" />
          <FAQChat speech="Drop your CLAUDE.md to get started" />
          <div>
            <h1 className="text-3xl font-bold">Comet</h1>
            <p className="text-dim">
              Stellar bounty terminal — ranked by Expected Value. Paste your CLAUDE.md to get a fit score and estimate.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-xs text-dim">XP</span>
            <div className="w-24 h-2 bg-card border-2 border-ink rounded-full overflow-hidden">
              <div className="h-full bg-lime" style={{ width: "60%" }} />
            </div>
          </div>
          {user ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-dim">{user.email}</span>
              <button
                onClick={async () => {
                  await supabase?.auth.signOut();
                  setUser(null);
                  setProjects([]);
                }}
                className="bg-bg text-ink font-bold px-3 py-1 rounded-full border-2 border-ink text-sm"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="bg-pop text-white font-bold px-4 py-2 rounded-full border-2 border-ink text-sm"
            >
              Sign In
            </Link>
          )}
          <a
            href={bounties.length > 0 ? bounties[0].bountyUrl : "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-pop text-white font-bold px-4 py-2 rounded-full border-2 border-ink text-sm hidden md:inline-block"
          >
            Open top bounty
          </a>
        </div>
      </header>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-3">Stellar Bounty Feed</h2>
        <div className="bg-card border-2 border-ink rounded-xl p-4 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-ink bg-bg">
                <th className="pb-2 font-bold text-ink">Bounty</th>
                <th className="pb-2 font-bold text-ink">Track</th>
                <th className="pb-2 font-bold text-ink right-aligned">Prize (est.)</th>
                <th className="pb-2 font-bold text-ink right-aligned">Odds</th>
                <th className="pb-2 font-bold text-ink right-aligned">EV (est.)</th>
                <th className="pb-2 font-bold text-ink right-aligned">Days left</th>
                <th className="pb-2 font-bold text-ink">Tags</th>
                <th className="pb-2 font-bold text-ink">Details</th>
              </tr>
            </thead>
            <tbody>
              {bounties.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-4 text-dim text-center">
                    No open bounties found.
                  </td>
                </tr>
              ) : (
                bounties.map((b) => (
                  <tr key={`${b.bountyId}-${b.trackName}`} className="border-b border-dim hover:bg-bg/50 transition-colors">
                    <td className="py-3">
                      <a
                        href={b.bountyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-pop hover:underline"
                      >
                        {b.bountyTitle}
                      </a>
                      {b.isEstimated && (
                        <span className="text-xs text-dim ml-2">(estimated submissions)</span>
                      )}
                    </td>
                    <td className="py-3">{b.trackName}</td>
                    <td className="py-3 right-aligned">
                      {b.countsAsCash ? `$${b.prizeUsd.toLocaleString()}` : `${b.prizeAmount.toLocaleString()} ${b.prizeAsset.toUpperCase()}`}
                    </td>
                    <td className="py-3 right-aligned">
                      {b.fieldKnown ? `${(b.marketOdds * 100).toFixed(1)}%` : "—"}
                    </td>
                    <td className="py-3 right-aligned font-bold">
                      {b.fieldKnown && b.countsAsCash ? (
                        <>
                          ${b.marketEvUsd.toLocaleString(undefined, {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 0,
                          })} <span className="text-xs text-dim">est.</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3 right-aligned">
                      {b.daysLeft == null ? "?" : b.daysLeft}
                    </td>
                    <td className="py-3">
                      {b.tags.slice(0, 4).map((t) => (
                        <span key={t} className="inline-block px-2 py-1 text-xs border border-dim rounded-full bg-bg/50 mr-1 mb-1">
                          {t}
                        </span>
                      ))}
                    </td>
                    <td className="py-3">
                      <button
                        onClick={() => {
                          setModalBounty(b);
                        }}
                        className="bg-bg text-ink font-bold px-3 py-1 rounded-full border-2 border-ink text-sm"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-dim">
            All EV and odds numbers are estimates. Prize counts only cash/stablecoin (USD, USDC, USDT). Unknown fields stay unranked.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-3">Analyze Your CLAUDE.md</h2>
        <div className="bg-card border-2 border-ink rounded-xl p-4 shadow-sm">
          <div className="mb-3">
            <label className="block text-sm font-medium mb-1">Select bounty</label>
            <select
              value={bountyId}
              onChange={(e) => setBountyId(e.target.value)}
              className="w-full bg-bg border-2 border-ink rounded px-3 py-2 text-sm"
            >
              <option value="">Choose a bounty…</option>
              {bounties.map((b) => (
                <option key={`${b.bountyId}-${b.trackName}`} value={b.bountyId}>
                  {b.bountyTitle} — {b.trackName}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-3">
            <label className="block text-sm font-medium mb-1">Paste your CLAUDE.md</label>
            <textarea
              className="w-full min-h-[200px] bg-bg border-2 border-ink rounded px-3 py-2 font-mono text-sm"
              placeholder="Paste your CLAUDE.md here…"
              value={claudeMd}
              onChange={(e) => setClaudeMd(e.target.value)}
            />
          </div>
          <button
            onClick={handleAnalyze}
            disabled={analyzing || !analyzeReady || !claudeMd.trim() || !bountyId.trim()}
            className="bg-pop text-white font-bold px-6 py-2 rounded-full border-2 border-ink disabled:opacity-50"
          >
            {analyzing ? "Waiting for Freighter…" : analyzeReady ? "Pay 5 testnet XLM and analyze" : "Analysis is off"}
          </button>
          <p className="mt-3 text-xs text-dim max-w-xl">
            One score costs 5 testnet XLM from Freighter to the demo treasury. Testnet coins are play money. Each payment can be used once.
          </p>
          {user && (
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="bg-bg border-2 border-ink rounded px-3 py-2 text-sm"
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
                className="bg-lime text-ink font-bold px-4 py-2 rounded-full border-2 border-ink disabled:opacity-50 text-sm"
              >
                {saving ? "Saving…" : "Save Project"}
              </button>
              {saveMsg && <span className="text-sm text-dim">{saveMsg}</span>}
            </div>
          )}
          {result && (
            <div className="mt-4">
              <pre className="bg-bg border-2 border-ink rounded px-3 py-3 text-sm overflow-auto max-h-[400px]">{result}</pre>
            </div>
          )}
        </div>
      </section>

      <section className="mb-8">
        <StellarConnect />
      </section>

      {modalBounty && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80 backdrop-blur-sm"
          onClick={() => setModalBounty(null)}
        >
          <div
            className="bg-card border-2 border-ink rounded-xl shadow-card text-ink w-full max-w-2xl mx-4 md:mx-40 mt-12 md:mt-24"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-ink mb-1">
                    {modalBounty.bountyTitle}
                  </h2>
                  {modalBounty.bountyUrl && (
                    <a
                      href={modalBounty.bountyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-pop text-white font-bold px-4 py-2 rounded-full border-2 border-ink text-sm inline-block mt-3"
                    >
                      Open bounty
                    </a>
                  )}
                </div>
                <button
                  onClick={() => setModalBounty(null)}
                  className="text-ink text-2xl font-bold leading-none p-1"
                  aria-label="Close details"
                >
                  &times;
                </button>
              </div>

              <dl className="space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Track
                    </p>
                    <p className="text-sm">{modalBounty.trackName}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Sponsor
                    </p>
                    <p className="text-sm">{modalBounty.sponsor || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Prize
                    </p>
                    <p className="text-sm">
                      {modalBounty.countsAsCash
                        ? `$${modalBounty.prizeUsd.toLocaleString()}`
                        : `${modalBounty.prizeAmount.toLocaleString()} {modalBounty.prizeAsset.toUpperCase()}`} ({modalBounty.prizeUsd.toLocaleString()} USD est.)
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Winners
                    </p>
                    <p className="text-sm">{modalBounty.winners}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Participants
                    </p>
                    <p className="text-sm">{modalBounty.participants ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Submissions
                    </p>
                    <div className="flex items-center gap-2">
                      <p className="text-sm">
                        {modalBounty.submissions ?? "—"}
                      </p>
                      {modalBounty.isEstimated && (
                        <span className="text-[10px] bg-lime text-ink font-bold px-2 py-0.5 rounded-full">
                          Estimated
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Deadline
                    </p>
                    <p className="text-sm">
                      {modalBounty.deadline
                        ? new Date(modalBounty.deadline).toLocaleDateString()
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Days left
                    </p>
                    <p className="text-sm">
                      {modalBounty.daysLeft == null ? "?" : modalBounty.daysLeft}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs uppercase text-dim tracking-wider mb-1">
                    Tags
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {modalBounty.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-block px-2 py-1 text-xs border border-dim rounded-full bg-bg/50"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs uppercase text-dim tracking-wider mb-1">
                    Eligibility
                  </p>
                  <p className="text-sm text-dim">
                    {modalBounty.eligibilityText || "—"}
                  </p>
                </div>

                <div className="pt-3 border-t border-dim/30">
                  <p className="text-xs uppercase text-dim tracking-wider mb-2">
                    Rules
                  </p>
                  <pre className="bg-bg border-2 border-ink rounded px-3 py-3 text-xs text-dim overflow-auto max-h-[240px] whitespace-pre-wrap">
                    {modalBounty.rawRulesText || "—"}
                  </pre>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-3">
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Est. hours
                    </p>
                    <p className="text-sm">{modalBounty.estHours}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-dim tracking-wider">
                      Estimated
                    </p>
                    <p className={`text-sm font-bold ${modalBounty.isEstimated ? "text-lime" : "text-ink"}`}>
                      {String(modalBounty.isEstimated)}
                    </p>
                  </div>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
