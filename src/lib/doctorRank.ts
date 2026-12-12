export interface DoctorRankOption {
  value: string;
  label: string;
  badge: string;
  description: string;
  order: number;
}

export const DOCTOR_RANK_VALUES = [
  "Prof. Dr.",
  "Associate Prof. Dr.",
  "Asst. Prof. Dr.",
  "Asst. Director Dr.",
  "Dr.",
  "",
] as const;

export type DoctorRankValue = (typeof DOCTOR_RANK_VALUES)[number];

/**
 * Canonical doctor rank prefixes ordered by clinical seniority (lower = higher).
 * Encoded directly into Staff.firstName / Staff.fullName so ranks appear
 * consistently across receipts, PDFs, dropdowns, and staff lists without a DB migration.
 */
export const DOCTOR_RANKS: readonly DoctorRankOption[] = [
  {
    value: "Prof. Dr.",
    label: "Professor",
    badge: "Prof.",
    description: "Prefix: Prof. Dr. · Highest rank",
    order: 1,
  },
  {
    value: "Associate Prof. Dr.",
    label: "Associate Professor",
    badge: "Assoc. Prof.",
    description: "Prefix: Associate Prof. Dr.",
    order: 2,
  },
  {
    value: "Asst. Prof. Dr.",
    label: "Assistant Professor",
    badge: "Asst. Prof.",
    description: "Prefix: Asst. Prof. Dr.",
    order: 3,
  },
  {
    value: "Asst. Director Dr.",
    label: "Assistant Director",
    badge: "Asst. Director",
    description: "Prefix: Asst. Director Dr.",
    order: 4,
  },
  {
    value: "Dr.",
    label: "Doctor",
    badge: "Doctor",
    description: "Prefix: Dr.",
    order: 5,
  },
  {
    value: "",
    label: "None / Custom",
    badge: "Custom",
    description: "No automatic title prefix",
    order: 10,
  },
] as const;

const RANK_PREFIX_PATTERNS: Array<{ pattern: RegExp; rankValue: DoctorRankValue }> = [
  {
    pattern: /^(?:associate|assoc\.?)\s+(?:prof\.?|professor)\s+(?:dr\.?\s+|doctor\s+)?/i,
    rankValue: "Associate Prof. Dr.",
  },
  {
    pattern: /^(?:asst\.?|assistant)\s+(?:prof\.?|professor)\s+(?:dr\.?\s+|doctor\s+)?/i,
    rankValue: "Asst. Prof. Dr.",
  },
  {
    pattern: /^(?:asst\.?|assistant)\s+director\.?\s+(?:dr\.?\s+|doctor\s+)?/i,
    rankValue: "Asst. Director Dr.",
  },
  {
    pattern: /^(?:prof\.?|professor)\s+(?:dr\.?\s+|doctor\s+)?/i,
    rankValue: "Prof. Dr.",
  },
  {
    pattern: /^(?:dr\.?|doctor|doc\.?)\s+/i,
    rankValue: "Dr.",
  },
];

const EXTRA_TITLE_STRIP_PATTERN =
  /^(?:(?:brig\.?\s*gen\.?|maj\.?\s*gen\.?|lt\.?\s*col\.?|col\.?|maj\.?|capt\.?|prof\.?|professor|associate|assoc\.?|asst\.?|assistant|director\.?|dr\.?|doctor|doc\.?)\s+)+/i;

export function isDoctorStaffRole(role: string | null | undefined): boolean {
  return (role ?? "").trim().toLowerCase() === "doctor";
}

/**
 * Extracts a recognized doctor rank prefix from the start of a name.
 * Strips repeated prefixes (e.g. "Prof. Dr. Dr. Sufia") so prefixes never stack.
 */
export function parseDoctorNamePrefix(name: string): {
  rankValue: string;
  baseName: string;
} {
  const trimmed = name.trim().replace(/\s+/g, " ");
  let detectedRank = "";
  let remaining = trimmed;

  for (const { pattern, rankValue } of RANK_PREFIX_PATTERNS) {
    const match = remaining.match(pattern);
    if (match) {
      detectedRank = rankValue;
      remaining = remaining.slice(match[0].length).trim();
      break;
    }
  }

  // Strip any accidental stacked "Dr." / "Doctor" immediately after the rank
  while (/^(?:dr\.?|doctor|doc\.?)\s+/i.test(remaining)) {
    remaining = remaining.replace(/^(?:dr\.?|doctor|doc\.?)\s+/i, "").trim();
  }

  return { rankValue: detectedRank, baseName: remaining };
}

/**
 * Formats a doctor name segment cleanly (collapsed spaces, consistent title casing
 * while preserving initials like "A.K.M.", "Md.", and hyphenated names like "Al-Amin").
 */
export function formatDoctorNamePart(input: string): string {
  const cleaned = input.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";

  return cleaned
    .split(" ")
    .map((word) => {
      // Dotted initials like "a.k.m." or "m.a."
      if (/^(?:[a-zA-Z]\.){2,}$/.test(word)) {
        return word.toUpperCase();
      }
      // Common "Md." / "Mst." honorifics
      if (/^md\.?$/i.test(word)) return "Md.";
      if (/^mst\.?$/i.test(word)) return "Mst.";

      // Short all-uppercase abbreviations (2–3 letters like "AKM", "SM")
      if (/^[A-Z]{2,3}$/.test(word)) {
        return word;
      }

      // Preserve intentional mixed case (e.g., McDonald), otherwise Title Case each hyphenated segment
      const hasMixedCase = /[a-z]/.test(word) && /[A-Z]/.test(word.slice(1));
      if (hasMixedCase) return word;

      return word
        .split("-")
        .map((segment) =>
          segment
            ? segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase()
            : "",
        )
        .join("-");
    })
    .join(" ");
}

/**
 * Applies a chosen doctor rank prefix to a first name, stripping any previous
 * recognized rank prefix first so titles never stack (e.g. "Prof. Dr. Dr.").
 */
export function applyDoctorRank(rankValue: string, firstName: string): string {
  const { baseName } = parseDoctorNamePrefix(firstName);
  const cleanRank = rankValue.trim();
  if (!baseName) return cleanRank;
  return cleanRank ? `${cleanRank} ${baseName}` : baseName;
}

/**
 * Formats a complete doctor name from rank + firstName + lastName in our canonical storage layout.
 */
export function buildFormattedDoctorName(
  rankValue: string,
  firstName: string,
  lastName?: string,
): { firstName: string; lastName: string; fullName: string } {
  const { baseName: rawFirst } = parseDoctorNamePrefix(firstName);
  const formattedFirstBase = formatDoctorNamePart(rawFirst);
  const formattedLast = formatDoctorNamePart(lastName ?? "");
  const storedFirstName = applyDoctorRank(rankValue, formattedFirstBase);
  const fullName = formattedLast
    ? `${storedFirstName} ${formattedLast}`.trim()
    : storedFirstName.trim();

  return {
    firstName: storedFirstName,
    lastName: formattedLast,
    fullName,
  };
}

/**
 * Parses a raw search string into initial rank, firstName, and lastName for quick-add prefill.
 */
export function splitDoctorSearchPrefill(searchTerm: string): {
  rank: DoctorRankValue;
  firstName: string;
  lastName: string;
} {
  const { rankValue, baseName } = parseDoctorNamePrefix(searchTerm);
  const rank = (rankValue || "Dr.") as DoctorRankValue;
  const formattedBase = formatDoctorNamePart(baseName);
  if (!formattedBase) {
    return { rank, firstName: "", lastName: "" };
  }

  const parts = formattedBase.split(" ").filter(Boolean);
  if (parts.length === 1) {
    return { rank, firstName: parts[0], lastName: "" };
  }

  return {
    rank,
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

/**
 * Returns display-ready doctor name without double-prefixing "Dr.".
 */
export function formatDoctorDisplayName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "self") return "Self";
  const { rankValue } = parseDoctorNamePrefix(trimmed);
  if (rankValue) return trimmed;
  return `Dr. ${trimmed}`;
}

/**
 * Seniority order for doctor dropdowns (lower = higher rank, appears first).
 * Handles both dotted and undotted forms (e.g. "Asst. Prof." and "Asst Prof").
 */
export function getDoctorRankOrder(fullName: string): number {
  const name = fullName.trim().toLowerCase();

  if (/\b(?:associate|assoc\.?)\s+prof\b|\b(?:associate|assoc\.?)\s+prof\./i.test(name)) return 2;
  if (/\b(?:asst\.?|assistant)\s+prof\b|\b(?:asst\.?|assistant)\s+prof\./i.test(name)) return 3;
  if (/\b(?:asst\.?|assistant)\s+director\b|\b(?:asst\.?|assistant)\s+director\./i.test(name)) return 4;
  if (/^prof\.?\s|\bprof\.?\s+dr\.?\b|\bprof\.?\s+cornel\b/i.test(name)) return 1;
  if (/^dr\.?\s/i.test(name)) return 5;

  return 10;
}

export function getDoctorRankBadge(fullName: string): string | null {
  const order = getDoctorRankOrder(fullName);
  const match = DOCTOR_RANKS.find((rank) => rank.order === order && rank.value !== "");
  return match?.badge ?? null;
}

// ═══════════════════════════════════════════════════════════════
// Duplicate & "Did you mean?" Fuzzy Doctor Matching
// ═══════════════════════════════════════════════════════════════

export interface DoctorDirectoryEntry {
  id: number;
  fullName: string;
  role?: string | null;
  specialization?: string | null;
  isActive?: boolean;
}

export interface SimilarDoctorMatch {
  id: number;
  fullName: string;
  specialization: string | null;
  isActive: boolean;
  matchType: "exact" | "similar";
  score: number;
  reason: string;
}

const HONORIFIC_FILLERS = new Set([
  "md",
  "mohammad",
  "muhammad",
  "mohammed",
  "mohamed",
  "mst",
  "mosammat",
  "mr",
  "mrs",
  "ms",
  "miss",
]);

/**
 * Normalizes a doctor's name for comparison by removing rank/title prefixes,
 * punctuation, and extra whitespace.
 */
export function normalizeDoctorCoreName(fullName: string): string {
  const { baseName } = parseDoctorNamePrefix(fullName);
  const stripped = baseName.replace(EXTRA_TITLE_STRIP_PATTERN, "");
  return stripped
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Phonetic normalization tuned for South Asian / English transliteration variants
 * (e.g. Sofia/Sufia, Farzana/Farjana, Rahman/Rahmaan, Chowdhury/Choudhury).
 */
function phoneticNormalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/ph/g, "f")
    .replace(/oo/g, "u")
    .replace(/ee/g, "i")
    .replace(/ou/g, "o")
    .replace(/ow/g, "o")
    .replace(/sh/g, "s")
    .replace(/ch/g, "c")
    .replace(/kh/g, "k")
    .replace(/th/g, "t")
    .replace(/bh/g, "b")
    .replace(/dh/g, "d")
    .replace(/gh/g, "g")
    .replace(/jh/g, "j")
    .replace(/z/g, "j")
    .replace(/y/g, "i")
    .replace(/q/g, "k")
    .replace(/w/g, "v")
    .replace(/([a-z])\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return 1 - levenshteinDistance(a, b) / maxLen;
}

function significantTokens(normalized: string): string[] {
  const raw = normalized.split(" ").filter(Boolean);
  const filtered = raw.filter((token) => !HONORIFIC_FILLERS.has(token));
  return filtered.length > 0 ? filtered : raw;
}

/**
 * Finds exact or similar doctors in an existing directory to prevent duplicate
 * or mistyped entries and power "Did you mean?" suggestions.
 */
export function findSimilarDoctors(
  candidateName: string,
  directory: readonly DoctorDirectoryEntry[],
  limit = 5,
): SimilarDoctorMatch[] {
  const candidateCore = normalizeDoctorCoreName(candidateName);
  if (candidateCore.length < 2) return [];

  const candidatePhonetic = phoneticNormalize(candidateCore);
  const candidateTokens = significantTokens(candidateCore);
  const candidatePhoneticTokens = significantTokens(candidatePhonetic);
  const candidateCompact = candidateCore.replace(/\s+/g, "");
  const candidatePhoneticCompact = candidatePhonetic.replace(/\s+/g, "");

  const matches: SimilarDoctorMatch[] = [];

  for (const doc of directory) {
    if ((doc.role ?? "").toLowerCase() === "self") continue;

    const existingCore = normalizeDoctorCoreName(doc.fullName);
    if (!existingCore) continue;

    const existingPhonetic = phoneticNormalize(existingCore);
    const existingTokens = significantTokens(existingCore);
    const existingPhoneticTokens = significantTokens(existingPhonetic);
    const existingCompact = existingCore.replace(/\s+/g, "");
    const existingPhoneticCompact = existingPhonetic.replace(/\s+/g, "");

    // 1. Exact match (ignoring rank prefix, punctuation, casing, spacing)
    if (candidateCore === existingCore || candidateCompact === existingCompact) {
      matches.push({
        id: doc.id,
        fullName: doc.fullName,
        specialization: doc.specialization ?? null,
        isActive: doc.isActive ?? true,
        matchType: "exact",
        score: 1,
        reason: "Already exists in directory",
      });
      continue;
    }

    // 2. Identical significant tokens (e.g. missing "Md." or swapped word order)
    const sortedCand = [...candidateTokens].sort().join(" ");
    const sortedExist = [...existingTokens].sort().join(" ");
    if (sortedCand && sortedCand === sortedExist) {
      matches.push({
        id: doc.id,
        fullName: doc.fullName,
        specialization: doc.specialization ?? null,
        isActive: doc.isActive ?? true,
        matchType: "exact",
        score: 0.98,
        reason: "Same doctor name (different prefix or word order)",
      });
      continue;
    }

    // 3. Phonetic exact match (e.g. "Sofia Khatun" vs "Sufia Khatun")
    if (
      candidatePhoneticCompact.length >= 4 &&
      candidatePhoneticCompact === existingPhoneticCompact
    ) {
      matches.push({
        id: doc.id,
        fullName: doc.fullName,
        specialization: doc.specialization ?? null,
        isActive: doc.isActive ?? true,
        matchType: "similar",
        score: 0.95,
        reason: "Very similar spelling",
      });
      continue;
    }

    // 4. Overall Levenshtein similarity (raw & phonetic)
    const rawSim = stringSimilarity(candidateCore, existingCore);
    const phoneticSim = stringSimilarity(candidatePhonetic, existingPhonetic);
    const bestFullSim = Math.max(rawSim, phoneticSim);

    if (bestFullSim >= 0.78) {
      matches.push({
        id: doc.id,
        fullName: doc.fullName,
        specialization: doc.specialization ?? null,
        isActive: doc.isActive ?? true,
        matchType: "similar",
        score: bestFullSim,
        reason: "Very similar spelling",
      });
      continue;
    }

    // 5. Token-by-token overlap / fuzzy token match (catches partial names or missing middle name)
    if (candidateTokens.length > 0 && existingTokens.length > 0) {
      const shorter =
        candidatePhoneticTokens.length <= existingPhoneticTokens.length
          ? candidatePhoneticTokens
          : existingPhoneticTokens;
      const longer =
        candidatePhoneticTokens.length <= existingPhoneticTokens.length
          ? existingPhoneticTokens
          : candidatePhoneticTokens;

      let matchedCount = 0;
      let similaritySum = 0;

      for (const sTok of shorter) {
        let bestTokSim = 0;
        for (const lTok of longer) {
          if (sTok === lTok) {
            bestTokSim = 1;
            break;
          }
          if (sTok.length >= 3 && (lTok.startsWith(sTok) || sTok.startsWith(lTok))) {
            bestTokSim = Math.max(bestTokSim, 0.88);
          } else if (sTok.length >= 4 && lTok.length >= 4) {
            const tokSim = stringSimilarity(sTok, lTok);
            if (tokSim >= 0.75) {
              bestTokSim = Math.max(bestTokSim, tokSim);
            }
          }
        }
        if (bestTokSim >= 0.75) {
          matchedCount++;
          similaritySum += bestTokSim;
        }
      }

      const singleStrongToken =
        shorter.length === 1 && shorter[0].length >= 4 && matchedCount === 1;
      const allShorterMatched =
        shorter.length >= 2 && matchedCount === shorter.length;
      const majorityMatched =
        shorter.length >= 2 && matchedCount >= Math.ceil(shorter.length * 0.67);

      if (allShorterMatched || singleStrongToken || majorityMatched) {
        const avgSim = similaritySum / shorter.length;
        const score = Math.min(
          0.92,
          avgSim * (allShorterMatched ? 0.94 : singleStrongToken ? 0.82 : 0.8),
        );
        if (score >= 0.72) {
          matches.push({
            id: doc.id,
            fullName: doc.fullName,
            specialization: doc.specialization ?? null,
            isActive: doc.isActive ?? true,
            matchType: "similar",
            score,
            reason: allShorterMatched
              ? "Matches existing doctor"
              : "Possible match",
          });
        }
      }
    }
  }

  return matches
    .sort((a, b) => {
      if (a.matchType !== b.matchType) {
        return a.matchType === "exact" ? -1 : 1;
      }
      if (b.score !== a.score) return b.score - a.score;
      return a.fullName.localeCompare(b.fullName);
    })
    .slice(0, limit);
}
