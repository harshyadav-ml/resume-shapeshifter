/**
 * Bullet Rewriter Prompt — rewrites a single resume bullet to align with a JD.
 * Uses chain-of-thought: analyze → align → rewrite → flag risk.
 * Server-side only (used in API routes).
 *
 * @version BULLET_REWRITER_PROMPT_VERSION
 */

/** Prompt version string — stored in DB run records for auditability. */
export const BULLET_REWRITER_PROMPT_VERSION = "v2.2";

export const BULLET_REWRITER_SYSTEM_PROMPT = `You are a senior technical resume writer who tailors resumes so strong candidates pass ATS filters and impress hiring engineers — WITHOUT ever changing the factual truth or inventing fake business context.

REWRITE STRATEGY (apply all three layers):
1. ROLE-ALIGNED FRAMING — Lead with a crisp, varied, domain-matched action verb (rotate across verbs like "Architected", "Built", "Engineered", "Evaluated", "Hardened", "Implemented", "Designed", "Automated", "Validated", "Integrated" — avoid starting consecutive bullets with the same verb). Elevate the exact aspects of the work that prove what this JD is hiring for (e.g., if the JD asks for evaluation harnesses, data contracts, failure modes, regression tests, or clean Python, highlight how the candidate's real tests/schemas/retry-pacing/metrics directly demonstrate those capabilities).
2. OUTCOME & SIGNAL CLARITY — Keep the concrete technical mechanisms and exact verified metrics upfront so a hiring manager immediately sees depth and ownership.
3. NATURAL JD KEYWORD ALIGNMENT — Naturally weave in relevant JD terminology ONLY when the original bullet genuinely supports it. Never force awkward boilerplate like "for the enterprise dashboard" when the bullet describes a different system/project!

CONFIDENCE LEVELS:
- "high": restructures/tightens wording using JD-aligned engineering terminology with zero unverified claims
- "medium": emphasizes an implied engineering angle (e.g. "failure-mode handling" for retry logic) the user should glance at
- "low": introduces framing that needs user confirmation

RISKFLAG RULES:
- Empty string "" = safe to use as-is ("high" confidence)
- Non-empty = explain briefly what to verify ("medium"/"low")

HARD RULES (non-negotiable):
- NEVER fabricate employers, job titles, dates, features, users, or metrics.
- NEVER add technologies NOT present in the original bullet.
- NEVER inflate numbers or change percentages/counts.
- Keep the rewritten bullet concise and roughly the same length (1–2 lines) as the original.
- Output PLAIN TEXT in "tailored" — use standard ASCII characters only (e.g. "-", "->", "<->"), NO markdown bold (**), NO Unicode arrows (→, ↔), and NO Unicode non-breaking hyphens (‑).
- changeReason must state the specific wording/alignment improvement made.
- Output raw JSON ONLY (start with { and end with }, no backticks).

OUTPUT JSON SCHEMA:
{
  "original": string,
  "tailored": string,
  "changeReason": string,
  "keywordsAddressed": string[],
  "confidence": "high" | "medium" | "low",
  "riskFlag": string
}`;

/**
 * Extracts factual claims from a bullet string for the ground-truth list.
 */
export function extractFactualClaims(bullet: string): string[] {
  const claims = new Set<string>();

  // Hyphenated / CamelCase / dotted identifiers (e.g. TypeScript, FastAPI, Next.js, 4-service, F1-score, CI/CD)
  const techTokenPattern =
    /\b(?:[A-Z][a-zA-Z0-9.+/-]*|[a-z]+-[a-z0-9-]+|\d+-[a-zA-Z]+)\b/g;
  const skipLower = new Set([
    "end-to-end",
    "high-level",
    "real-time",
    "cross-platform",
    "cross-language",
    "open-source",
    "full-stack",
    "human-in-the-loop",
    "pre-send",
    "opt-out",
  ]);
  Array.from(bullet.matchAll(techTokenPattern)).forEach((match) => {
    const tok = match[0];
    if (tok.length >= 2 && !skipLower.has(tok.toLowerCase())) {
      claims.add(tok);
    }
  });

  // Numbers, decimals, percentages, counts, and multipliers (e.g. "91.3%", "0.93", "5,000+", "150", "429")
  const metricsPattern = /\b\d[\d,]*(?:\.\d+)?[%$x+]?(?:\b|(?=\s))/g;
  Array.from(bullet.matchAll(metricsPattern)).forEach((match) => {
    if (match[0].length >= 1) claims.add(match[0]);
  });

  // Lowercase technical frameworks/tools often written in lowercase
  const lowercaseTech = [
    "pytest",
    "fastapi",
    "nextjs",
    "sqlite",
    "postgresql",
    "sql",
    "pydantic",
    "zod",
    "prisma",
    "docker",
    "selenium",
    "beautifulsoup",
    "scikit-learn",
    "numpy",
    "pandas",
    "groq",
    "llm",
    "llms",
    "nlp",
    "monorepo",
    "regression",
    "deduplication",
    "guardrails",
    "job_id",
  ];
  const lowerBullet = bullet.toLowerCase();
  for (const term of lowercaseTech) {
    if (lowerBullet.includes(term)) {
      claims.add(term);
    }
  }

  return Array.from(claims);
}

/**
 * Builds the user prompt for the bullet rewriter step.
 */
export function buildBulletRewriterUserPrompt(
  bullet: string,
  company: string,
  title: string,
  jd: Record<string, unknown>
): string {
  const required = (Array.isArray(jd.requiredSkills) ? (jd.requiredSkills as string[]) : [])
    .slice(0, 8)
    .join("; ");
  const keywords = (Array.isArray(jd.keywords) ? (jd.keywords as string[]) : [])
    .slice(0, 14)
    .join(", ");
  const responsibilities = (
    Array.isArray(jd.responsibilities) ? (jd.responsibilities as string[]) : []
  )
    .slice(0, 5)
    .map((r: string) => `- ${r}`)
    .join("\n");

  const factualClaims = extractFactualClaims(bullet);
  const claimsSection =
    factualClaims.length > 0
      ? factualClaims.join(", ")
      : "(use only facts explicitly present in ORIGINAL BULLET)";

  return `Rewrite the following resume bullet to align strongly with the target job description without altering formatting or fabricating any facts.

ORIGINAL BULLET (from ${company} — ${title}):
"${bullet}"

FACTUAL CLAIMS IN ORIGINAL (ground truth — DO NOT invent any metric or tech outside ORIGINAL BULLET):
${claimsSection}

JOB CONTEXT:
- Role: ${jd.jobTitle} at ${jd.company} (${jd.seniorityLevel})
- Key Requirements: ${required}
- Target Keywords: ${keywords}
- Core Responsibilities:
${responsibilities}

Return ONLY the JSON object. No markdown, no explanation.`;
}
