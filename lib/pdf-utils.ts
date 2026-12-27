/**
 * lib/pdf-utils.ts — Shared utilities for @react-pdf/renderer components.
 *
 * Provides:
 * - `safeText`          — coerces any value to a safe, trimmed string for PDF rendering
 * - `sanitizeFilename`  — produces a clean filename with no consecutive hyphens
 */

/**
 * Coerces an unknown value to a printable string suitable for use inside
 * @react-pdf/renderer `<Text>` nodes.
 *
 * - `null` and `undefined` → `fallback` (default `""`)
 * - Numbers and booleans → coerced via `String()`
 * - Objects → `JSON.stringify()` (should not happen in practice, but safe)
 * - Strings → trimmed
 *
 * @param val      The value to coerce.
 * @param fallback Returned when `val` is null or undefined. Defaults to `""`.
 */
/**
 * Normalizes Unicode characters that standard PDF Type-1 Helvetica lacks glyphs for
 * (e.g. U+2011 non-breaking hyphens emitted by LLMs) into visible WinAnsi characters.
 */
function normalizePdfTypography(text: string): string {
  return text
    .replace(/[\u2010\u2011\u2012\u2212]/g, "-") // hyphens / non-breaking hyphen / minus -> ASCII hyphen
    .replace(/\u2194/g, "<->")                     // bidirectional arrow -> ASCII arrow
    .replace(/\u2192/g, "->")                      // right arrow -> ASCII arrow
    .replace(/\u2190/g, "<-")                      // left arrow -> ASCII arrow
    .replace(/\u21D2/g, "=>")                      // double right arrow -> ASCII arrow
    .replace(/\u2264/g, "<=")                      // less than or equal -> ASCII
    .replace(/\u2265/g, ">=")                      // greater than or equal -> ASCII
    .replace(/\u2248/g, "~")                       // approximately equal -> ASCII tilde
    .replace(/\u2026/g, "...")                     // ellipsis -> ASCII dots
    .replace(/[\u00A0\u202F\u2007]/g, " ")         // non-breaking / narrow spaces -> regular space
    .replace(/[\u2018\u2019]/g, "'")               // smart single quotes -> ASCII apostrophe
    .replace(/[\u201C\u201D]/g, '"')               // smart double quotes -> ASCII quote
    .replace(/[\u200B-\u200D\uFEFF]/g, "")         // zero-width characters -> strip
    .trim();
}

export function safeText(val: unknown, fallback = ""): string {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") return normalizePdfTypography(val);
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  try {
    return normalizePdfTypography(JSON.stringify(val));
  } catch {
    return fallback;
  }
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
 * Ensures external hyperlinks in PDF `<Link src="...">` always carry an
 * explicit protocol (`https://`, `http://`, `mailto:`, or `tel:`).
 */
export function normalizePdfUrl(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

/**
 * Strips protocol / www prefix for compact contact link labels in PDFs.
 */
export function formatPdfLinkLabel(raw?: string): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^mailto:/i, "")
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/\/+$/, "");
}
