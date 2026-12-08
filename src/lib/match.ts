import type { Advocate } from "../types";

const TITLES = new Set([
  "adv",
  "advocate",
  "mr",
  "mrs",
  "ms",
  "miss",
  "dr",
  "prof",
  "esq",
  "hon",
]);

function nameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((token) => token && !TITLES.has(token));
}

function tokenScore(a: string, b: string): number {
  if (a === b) return 1;

  // Allow initials to match full names
  if (
    (a.length === 1 && b.startsWith(a)) ||
    (b.length === 1 && a.startsWith(b))
  ) {
    return 1;
  }

  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;

    for (let j = 1; j <= b.length; j++) {
      const above = previous[j];

      previous[j] = Math.min(
        previous[j] + 1,
        previous[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );

      diagonal = above;
    }
  }

  const similarity = 1 - previous[b.length] / Math.max(a.length, b.length);

  return similarity >= 0.75 ? similarity : 0;
}

export function nameSimilarity(a: string, b: string): number {
  const ta = nameTokens(a);
  const tb = nameTokens(b);

  if (ta.length === 0 || tb.length === 0) return 0;

  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];

  const unmatched = [...long];
  let total = 0;

  for (const token of short) {
    let bestIndex = -1;
    let bestScore = 0;

    unmatched.forEach((candidate, index) => {
      const score = tokenScore(token, candidate);

      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });

    if (bestIndex !== -1) {
      total += bestScore;
      unmatched.splice(bestIndex, 1);
    }
  }

  const score = total / short.length;

  return short.length < 2 ? Math.min(score, 0.5) : score;
}

export function findAdvocate(
  name: string,
  advocates: Advocate[],
  threshold = 0.85,
): Advocate | null {
  let best: Advocate | null = null;
  let bestScore = 0;

  for (const advocate of advocates) {
    const score = nameSimilarity(name, advocate.name);

    if (score > bestScore) {
      best = advocate;
      bestScore = score;
    }
  }

  return bestScore >= threshold ? best : null;
}
