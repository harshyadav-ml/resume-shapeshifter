/**
 * Zod schemas for all data models.
 * These mirror the TypeScript interfaces in types/index.ts exactly
 * and are used to validate LLM JSON responses at runtime.
 *
 * This file also exports:
 * - `ResumeIngestionSchema` — permissive schema for raw CSV/plain-text imports
 * - `StepInputSchemas` — per-step API route body validators
 */

import { z } from "zod";

// ── Coercion Helpers ─────────────────────────────────────────────────────────
/** Coerces null/undefined strings into a trimmed fallback rather than failing validation. */
function safeStr(fallback = "") {
  return z
    .union([z.string(), z.null(), z.undefined()])
    .transform((v) => (typeof v === "string" && v.trim() ? v.trim() : fallback))
    .catch(fallback);
}

/** Sanitizes an array of strings: filters non-strings/empties, trims, caps item length and count. */
function safeStringArray(maxItems: number, maxItemLen: number) {
  return z
    .union([z.array(z.unknown()), z.null(), z.undefined()])
    .transform((arr) =>
      Array.isArray(arr)
        ? arr
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim().slice(0, maxItemLen))
            .slice(0, maxItems)
        : []
    )
    .catch([]);
}

/** Validates email if formatted cleanly; converts null/"N/A"/invalid strings to "". */
const safeEmail = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (typeof v !== "string") return "";
    const trimmed = v.trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : "";
  })
  .catch("");

/** Sanitizes a URL/link string, clearing obvious placeholders like "N/A". */
function safeLinkStr() {
  return z
    .union([z.string(), z.null(), z.undefined()])
    .transform((v) => {
      if (typeof v !== "string") return "";
      const s = v.trim();
      if (!s || /^(none|n\/a|na|null|undefined|-)$/i.test(s)) return "";
      return s;
    })
    .catch("");
}

export const ContactLinkSchema = z.object({
  label: safeStr("Link"),
  url: safeLinkStr(),
});

export const SkillCategorySchema = z.object({
  category: safeStr("Technical Skills"),
  items: safeStringArray(30, 80),
});

export const CertificationLinkSchema = z.object({
  name: safeStr(""),
  url: safeLinkStr(),
});

// ── Resume ──────────────────────────────────────────────────────────────────

export const ContactInfoSchema = z.object({
  /** Default to "Candidate" for anonymized resumes rather than crashing Step 1. */
  name: safeStr("Candidate"),
  headline: safeStr(""),
  email: safeEmail,
  phone: safeStr(""),
  location: safeStr(""),
  linkedin: safeLinkStr(),
  github: safeLinkStr(),
  website: safeLinkStr(),
  links: z.array(ContactLinkSchema).default([]).catch([]),
});

export const ExperienceEntrySchema = z.object({
  /**
   * Company name — coerced to a non-empty string.
   * If the LLM returns "" (e.g. for independent projects or training roles),
   * silently substitutes a sensible default rather than failing validation.
   */
  company: safeStr("Independent / Self-Directed"),
  /**
   * Job title — same defensive coercion as company.
   */
  title: safeStr("Independent Project"),
  startDate: safeStr(""),
  endDate: safeStr(""),
  location: safeStr(""),
  url: safeLinkStr(),
  /**
   * Each bullet is trimmed and capped at 500 chars; empty entries are filtered out
   * without discarding valid sibling bullets.
   */
  bullets: safeStringArray(15, 500),
});

export const ProjectEntrySchema = z.object({
  name: safeStr("Project"),
  description: safeStr(""),
  startDate: safeStr(""),
  endDate: safeStr(""),
  location: safeStr(""),
  url: safeLinkStr(),
  bullets: safeStringArray(15, 500),
  technologies: safeStringArray(30, 80),
});

export const EducationEntrySchema = z.object({
  institution: safeStr(""),
  degree: safeStr(""),
  field: safeStr(""),
  startDate: safeStr(""),
  graduationDate: safeStr(""),
  location: safeStr(""),
  gpa: safeStr(""),
  coursework: safeStr(""),
  url: safeLinkStr(),
});

export const ResumeProfileSchema = z.object({
  contact: ContactInfoSchema,
  summary: safeStr(""),
  skills: safeStringArray(50, 80),
  skillCategories: z.array(SkillCategorySchema).default([]).catch([]),
  experience: z.array(ExperienceEntrySchema).default([]).catch([]),
  projects: z.array(ProjectEntrySchema).default([]).catch([]),
  education: z.array(EducationEntrySchema).default([]).catch([]),
  certifications: safeStringArray(30, 120),
  certificationLinks: z.array(CertificationLinkSchema).default([]).catch([]),
});

// ── ResumeIngestionSchema ────────────────────────────────────────────────────
/**
 * Intentionally permissive schema for raw CSV / plain-text resume imports.
 * - Strips surrounding whitespace from all string fields.
 * - Coerces comma-separated skills strings into arrays via .transform().
 * - Does NOT enforce min-lengths (raw data may have placeholder values).
 *
 * Use this at the ingestion boundary; use `ResumeProfileSchema` for LLM output validation.
 */
export const ResumeIngestionSchema = z.object({
  contact: z.object({
    name: z.string().transform((s) => s.trim()),
    email: z.string().transform((s) => s.trim()),
    phone: z.string().optional().default("").transform((s) => s.trim()),
    location: z.string().optional().default("").transform((s) => s.trim()),
    linkedin: z.string().optional().default("").transform((s) => s.trim()),
    github: z.string().optional().default("").transform((s) => s.trim()),
  }),
  summary: z.string().default("").transform((s) => s.trim()),
  /**
   * Skills may arrive as a comma-separated string or as an array.
   * We normalise both forms into a clean string[].
   */
  skills: z
    .union([
      z.array(z.string()),
      z.string().transform((s) =>
        s
          .split(",")
          .map((sk) => sk.trim())
          .filter(Boolean)
      ),
    ])
    .default([]),
  experience: z
    .array(
      z.object({
        company: z.string().transform((s) => s.trim()),
        title: z.string().transform((s) => s.trim()),
        startDate: z.string().transform((s) => s.trim()),
        endDate: z.string().transform((s) => s.trim()),
        bullets: z.array(z.string()).default([]),
      })
    )
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string().transform((s) => s.trim()),
        description: z.string().transform((s) => s.trim()),
        bullets: z.array(z.string()).default([]),
        technologies: z.array(z.string()).default([]),
      })
    )
    .default([]),
  education: z
    .array(
      z.object({
        institution: z.string().transform((s) => s.trim()),
        degree: z.string().transform((s) => s.trim()),
        field: z.string().transform((s) => s.trim()),
        graduationDate: z.string().transform((s) => s.trim()),
        gpa: z.string().optional().default(""),
      })
    )
    .default([]),
  certifications: z.array(z.string()).default([]),
});

// ── Job Description ─────────────────────────────────────────────────────────

export const SeniorityLevelSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    const norm = typeof val === "string" ? val.trim().toLowerCase() : "";
    if (norm === "intern" || norm.includes("intern")) return "intern" as const;
    if (norm === "junior" || norm.includes("entry") || norm === "jr") return "junior" as const;
    if (norm === "senior" || norm.includes("sr") || norm === "staff") return "senior" as const;
    if (norm === "lead" || norm.includes("manager")) return "lead" as const;
    if (norm === "principal" || norm.includes("architect") || norm.includes("director"))
      return "principal" as const;
    return "mid" as const;
  })
  .catch("mid");

export const JobDescriptionProfileSchema = z.object({
  jobTitle: safeStr("Target Role"),
  company: safeStr("Target Company"),
  requiredSkills: safeStringArray(40, 120),
  preferredSkills: safeStringArray(40, 120),
  responsibilities: safeStringArray(30, 500),
  qualifications: safeStringArray(30, 500),
  tools: safeStringArray(40, 100),
  keywords: safeStringArray(40, 100),
  seniorityLevel: SeniorityLevelSchema,
  domainSignals: safeStringArray(20, 100),
  softSkills: safeStringArray(20, 100),
});

// ── Match Score ──────────────────────────────────────────────────────────────

const clampedScore = z
  .number()
  .transform((n) => Math.min(100, Math.max(0, Math.round(n))))
  .catch(0);

const nonNegInt = z
  .number()
  .transform((n) => Math.max(0, Math.round(n)))
  .catch(0);

export const MatchScoreSchema = z.object({
  matched_skills: nonNegInt,
  total_required_skills: nonNegInt,
  overallScore: clampedScore,
  skillCoverageScore: clampedScore,
  responsibilityAlignmentScore: clampedScore,
  keywordScore: clampedScore,
  seniorityScore: clampedScore,
  criticalMissingRequirements: safeStringArray(30, 150),
  explanation: safeStr(""),
});

// ── Tailored Resume ─────────────────────────────────────────────────────────

export const ConfidenceLevelSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    const norm = typeof val === "string" ? val.trim().toLowerCase() : "";
    if (norm === "low") return "low" as const;
    if (norm === "medium" || norm === "med") return "medium" as const;
    return "high" as const;
  })
  .catch("medium");

export const RewrittenBulletSchema = z.object({
  /** Original bullet text — must be non-empty. */
  original: z.string().min(1),
  /**
   * Tailored bullet text — trimmed and capped at 600 chars to guard against runaway output.
   */
  tailored: z
    .string()
    .min(1)
    .transform((s) => s.trim().slice(0, 600)),
  changeReason: safeStr("Tailored for target role alignment"),
  keywordsAddressed: safeStringArray(20, 80),
  confidence: ConfidenceLevelSchema,
  riskFlag: safeStr(""),
});

export const TailoredExperienceEntrySchema = z.object({
  company: safeStr("Independent / Self-Directed"),
  title: safeStr("Independent Project"),
  location: safeStr(""),
  url: safeLinkStr(),
  bullets: z.array(RewrittenBulletSchema).default([]).catch([]),
});

export const TailoredProjectEntrySchema = z.object({
  name: safeStr("Project"),
  description: safeStr(""),
  startDate: safeStr(""),
  endDate: safeStr(""),
  location: safeStr(""),
  url: safeLinkStr(),
  technologies: safeStringArray(30, 80),
  bullets: z.array(RewrittenBulletSchema).default([]).catch([]),
});

export const TailoredResumeSchema = z.object({
  tailoredSummary: safeStr(""),
  tailoredSkills: safeStringArray(60, 80),
  tailoredSkillCategories: z.array(SkillCategorySchema).default([]).catch([]),
  tailoredExperience: z.array(TailoredExperienceEntrySchema).default([]).catch([]),
  tailoredProjects: z.array(TailoredProjectEntrySchema).default([]).catch([]),
  /**
   * originalSkills is stored alongside the tailored resume for hallucination
   * cross-checking in prompts (verifying tailored skills ⊆ original skills ∪ JD skills).
   */
  originalSkills: safeStringArray(60, 80),
});

// ── Gap Analysis ────────────────────────────────────────────────────────────

export const GapImportanceSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    const norm = typeof val === "string" ? val.trim().toLowerCase() : "";
    if (norm === "high") return "high" as const;
    if (norm === "low") return "low" as const;
    return "medium" as const;
  })
  .catch("medium");

export const ResumeGapSchema = z.object({
  name: safeStr("Qualification Gap"),
  importance: GapImportanceSchema,
  jdEvidence: safeStr(""),
  resumeEvidence: safeStr(""),
  suggestedAction: safeStr("Review this requirement against your experience before applying."),
  canSafelyAdd: z.boolean().catch(false),
});

export const GapAnalysisResultSchema = z.object({
  gaps: z.array(ResumeGapSchema).default([]).catch([]),
});

// ── Tailoring Run ───────────────────────────────────────────────────────────

export const SummaryRewriteResultSchema = z.object({
  tailoredSummary: safeStr(""),
  changeReason: safeStr(""),
});

export const TailoringRunSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  resumeProfile: ResumeProfileSchema,
  jdProfile: JobDescriptionProfileSchema,
  originalScore: MatchScoreSchema,
  tailoredResume: TailoredResumeSchema,
  tailoredScore: MatchScoreSchema,
  gaps: z.array(ResumeGapSchema).default([]),
});

// ── Step Input Schemas ───────────────────────────────────────────────────────
/**
 * Per-step Zod schemas for validating API route request bodies BEFORE calling
 * the LLM. This decouples input validation from LLM output validation and
 * ensures type-safe access throughout the route handler.
 *
 * Keys match the ?step=N query parameter.
 */
export const StepInputSchemas = {
  /** Step 1: Parse resume — body: { resumeText: string } */
  "1": z.object({
    resumeText: z.string().min(1, "resumeText must be a non-empty string"),
  }),
  /** Step 2: Parse JD — body: { jdText: string } */
  "2": z.object({
    jdText: z.string().min(1, "jdText must be a non-empty string"),
  }),
  /** Step 3: Score original — body: { resumeProfile, jdProfile } */
  "3": z.object({
    resumeProfile: ResumeProfileSchema,
    jdProfile: JobDescriptionProfileSchema,
  }),
  /**
   * Step 4: Rewrite a single bullet or batch of bullets —
   * body: { bullet?: string, bullets?: string[], company: string, title: string, jdProfile }
   */
  "4": z
    .object({
      bullet: z.string().min(1, "bullet must be a non-empty string").optional(),
      bullets: z
        .array(z.string().min(1, "each bullet must be a non-empty string"))
        .optional(),
      company: z.string().min(1, "company must be a non-empty string"),
      title: z.string().min(1, "title must be a non-empty string"),
      jdProfile: JobDescriptionProfileSchema,
    })
    .refine(
      (data) =>
        data.bullet !== undefined ||
        (Array.isArray(data.bullets) && data.bullets.length > 0),
      {
        message: "Either 'bullet' or 'bullets' array must be provided",
      }
    ),
  /** Step 5: Gap analysis — body: { resumeProfile, jdProfile } */
  "5": z.object({
    resumeProfile: ResumeProfileSchema,
    jdProfile: JobDescriptionProfileSchema,
  }),
  /** Step 6: Score tailored — body: { resumeProfile, jdProfile } */
  "6": z.object({
    resumeProfile: ResumeProfileSchema,
    jdProfile: JobDescriptionProfileSchema,
  }),
  /** Step 7: Tailor summary — body: { resumeProfile, jdProfile } */
  "7": z.object({
    resumeProfile: ResumeProfileSchema,
    jdProfile: JobDescriptionProfileSchema,
  }),
} as const;

// ── Type exports (inferred from Zod) ────────────────────────────────────────

export type ZodResumeProfile = z.infer<typeof ResumeProfileSchema>;
export type ZodJobDescriptionProfile = z.infer<typeof JobDescriptionProfileSchema>;
export type ZodMatchScore = z.infer<typeof MatchScoreSchema>;
export type ZodRewrittenBullet = z.infer<typeof RewrittenBulletSchema>;
export type ZodTailoredResume = z.infer<typeof TailoredResumeSchema>;
export type ZodResumeGap = z.infer<typeof ResumeGapSchema>;
export type ZodGapAnalysisResult = z.infer<typeof GapAnalysisResultSchema>;
export type ZodTailoringRun = z.infer<typeof TailoringRunSchema>;
export type ZodResumeIngestion = z.infer<typeof ResumeIngestionSchema>;

