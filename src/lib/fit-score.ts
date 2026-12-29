export type FitScore = { score: number; reason: string };

function extractJsonObject(text: string): unknown {
  const cleaned = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  const start = cleaned.indexOf("{");
  if (start === -1) return undefined;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < cleaned.length; i += 1) {
    const char = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) return JSON.parse(cleaned.slice(start, i + 1));
    }
  }

  return undefined;
}

export function parseFitScore(text: string): FitScore | null {
  let data: unknown;
  try {
    data = extractJsonObject(text);
  } catch {
    return null;
  }

  if (typeof data !== "object" || data === null) return null;

  const record = data as Record<string, unknown>;
  const rawScore = record.score;
  if (rawScore === null || rawScore === undefined) return null;
  const score = typeof rawScore === "number" ? rawScore : Number(rawScore);
  if (!Number.isFinite(score)) return null;

  const reason = typeof record.reason === "string" ? record.reason : "";
  if (!reason.trim()) return null;

  return {
    score: Math.min(5, Math.max(0, Math.round(score))),
    reason: reason.slice(0, 500),
  };
}