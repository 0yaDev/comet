"use client";

import React, { useState, useCallback } from "react";
import faqData from "@/data/faq.json";

type FAQItem = {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
};

export function FAQChat({ speech }: { speech?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [userInput, setUserInput] = useState("");
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showInput, setShowInput] = useState(false);

  const displaySpeech = selectedAnswer ?? speech ?? "Drop your CLAUDE.md to get started";

  const matchFAQ = useCallback((input: string): FAQItem | null => {
    const words = input.toLowerCase().split(/\s+/);
    let best: FAQItem | null = null;
    let bestScore = 0;

    for (const item of faqData as FAQItem[]) {
      let score = 0;
      for (const word of words) {
        if (item.keywords.some((k) => k.includes(word) || word.includes(k))) {
          score += 1;
        }
      }
      if (score > bestScore && score >= 2) {
        bestScore = score;
        best = item;
      }
    }
    return best;
  }, []);

  const handleInput = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim()) return;
    const match = matchFAQ(userInput);
    if (match) {
      setSelectedAnswer(match.answer);
      setShowInput(false);
    } else {
      setSelectedAnswer("I'm not sure about that. Try asking about bounties, CLAUDE.md analysis, or Stellar wallet.");
      setShowInput(false);
    }
    setUserInput("");
  }, [userInput, matchFAQ]);

  const handleSelect = useCallback((question: string) => {
    const item = (faqData as FAQItem[]).find((f) => f.question === question);
    if (item) {
      setSelectedAnswer(item.answer);
      setShowInput(false);
    }
  }, []);

  return (
    <div className="comet-faq-panel">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="bg-bg border-2 border-ink rounded-full px-4 py-2 text-sm font-bold hover:bg-pop hover:text-white transition-colors"
      >
        {isOpen ? "Hide Help" : "Help / FAQ"}
      </button>

      {isOpen && (
        <div className="mt-3 bg-card border-2 border-ink rounded-xl p-4 shadow-card">
          <h3 className="text-sm font-bold mb-3 text-ink">Comet FAQ</h3>

          <div className="mb-4">
            <label className="text-xs text-dim block mb-1">Quick questions:</label>
            <div className="flex flex-wrap gap-2">
              {(faqData as FAQItem[]).slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.question)}
                  className="text-xs border border-dim rounded-full px-3 py-1 bg-bg/50 hover:bg-pop hover:text-white transition-colors"
                >
                  {item.question}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <label className="text-xs text-dim block mb-1">Or ask your own:</label>
            <form onSubmit={handleInput} className="flex gap-2">
              <input
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                placeholder="Ask about bounties, CLAUDE.md, Stellar…"
                className="flex-1 bg-bg border-2 border-ink rounded px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={!userInput.trim()}
                className="bg-pop text-white font-bold px-4 py-2 rounded-full border-2 border-ink disabled:opacity-50 text-sm"
              >
                Ask
              </button>
            </form>
          </div>

          {selectedAnswer && (
            <div className="bg-bg border-2 border-ink rounded-lg p-3 text-sm text-ink">
              <span className="text-xs text-dim font-bold">Comet:</span>{" "}
              {selectedAnswer}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
