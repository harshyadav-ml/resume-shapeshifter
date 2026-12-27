/**
 * lib/utils.ts — Shared pure utilities.
 *
 * Exports:
 * - `cn`              — class-name merging (re-exported from "cn")
 * - `mergeSkills`     — surfaces JD-matched skills first in the skills list
 * - `sanitizeFilename` — produces a clean, hyphen-safe filename string
 */

import type { SkillCategory } from "@/types";

export { cn } from "cn";

/**
 * Merges a resume's skill list with JD required/preferred skills.
 *
 * Skills that appear in both the resume AND the JD (required or preferred)
 * are floated to the top in JD priority order. Remaining resume skills
 * follow in their original order.
 *
 * @param resumeSkills   Skills extracted from the candidate's resume.
 * @param requiredSkills Required skills from the job description.
 * @param preferredSkills Preferred skills from the job description.
 * @returns Merged, deduplicated skill list with JD-matched skills first.
 */
export function mergeSkills(
  resumeSkills: string[],
  requiredSkills: string[],
  preferredSkills: string[]
): string[] {
  const resumeLower = new Set(resumeSkills.map((s) => s.toLowerCase()));
  const jdMatched: string[] = [];
  for (const skill of [...requiredSkills, ...preferredSkills]) {
    if (resumeLower.has(skill.toLowerCase()) && !jdMatched.includes(skill)) {
      jdMatched.push(skill);
    }
  }
  const remaining = resumeSkills.filter((s) => !jdMatched.includes(s));
  return [...jdMatched, ...remaining];
}

/**
 * Preserves skill category groupings from the original resume while floating
 * JD-matched skills to the front of each category (truthful ordering).
 */
export function mergeSkillCategories(
  categories: SkillCategory[],
  requiredSkills: string[],
  preferredSkills: string[]
): SkillCategory[] {
  return categories
    .filter((cat) => cat.category && Array.isArray(cat.items) && cat.items.length > 0)
    .map((cat) => ({
      category: cat.category,
      items: mergeSkills(cat.items, requiredSkills, preferredSkills),
    }));
}

/**
 * Normalizes a URL/link string into a clickable href (adds https:// if protocol omitted).
 */
export function normalizeExternalUrl(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

/**
 * Formats a URL into a clean compact display label (e.g. "linkedin.com/in/user").
 */
export function displayLinkText(raw?: string): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^mailto:/i, "")
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/\/+$/, "");
}

/**
 * Sanitizes a string for use as a PDF download filename.
 *
 * - Replaces any character that is not alphanumeric, dot, or hyphen with `-`.
 * - Collapses consecutive hyphens into a single hyphen.
 * - Trims leading and trailing hyphens.
 *
 * @example
 * sanitizeFilename("Acme Corp. (NYC)") // → "Acme-Corp.-NYC"
 * sanitizeFilename("--bad--name--")    // → "bad-name"
 *
 * @param name Raw name string (e.g. a company name from the JD profile).
 */
export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9.\-]/g, "-") // replace non-safe chars
    .replace(/-{2,}/g, "-")            // collapse consecutive hyphens
    .replace(/^-+|-+$/g, "");          // trim leading/trailing hyphens
}

/**
 * Detects whether a text string actually contains raw PDF internals,
 * ZIP/DOCX binary, or control-character binary garbage instead of prose.
 */
export function looksLikeRawBinaryOrPdfSyntax(text: string): boolean {
  if (!text) return false;
  const trimmed = text.trimStart();

  // Classic binary magic headers
  if (trimmed.startsWith("%PDF-") || trimmed.startsWith("PK\x03\x04")) {
    return true;
  }

  // Sliced/truncated PDF object syntax (e.g. from FileReader.readAsText on a PDF)
  const hasPdfObj = /\bendobj\b|\b\d+\s+\d+\s+obj\b/.test(text);
  const hasPdfDictKeys =
    /\/(?:Type\s*\/(?:Page|Annot|Catalog|Font|XObject)|Subtype\s*\/|StructParent|FlateDecode|MediaBox|FontDescriptor|Rect\s*\[)/.test(
      text
    );
  if (hasPdfObj && hasPdfDictKeys) {
    return true;
  }

  // High concentration of replacement/control bytes (binary corruption)
  const sample = text.slice(0, 2000);
  const controlMatches = sample.match(/[\x00-\x08\x0E-\x1F\uFFFD]/g);
  if (controlMatches && controlMatches.length > Math.max(8, sample.length * 0.03)) {
    return true;
  }

  return false;
}
