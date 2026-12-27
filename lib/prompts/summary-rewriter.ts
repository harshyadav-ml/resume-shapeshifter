/**
 * Summary Rewriter Prompt — tailors the candidate's Professional Summary to match the JD.
 * Grounded strictly in verified resume facts; preserves concise 2–4 line formatting.
 *
 * @version SUMMARY_REWRITER_PROMPT_VERSION
 */

export const SUMMARY_REWRITER_PROMPT_VERSION = "v1.0";

export const SUMMARY_REWRITER_SYSTEM_PROMPT = `You are a senior technical resume writer. Tailor ONLY the candidate's Professional Summary wording so it speaks directly to the target job description while preserving the concise 2–4 sentence structure and keeping every claim 100% truthful.

RULES (mandatory):
- Use ONLY skills, projects, experience, degrees, graduation years, and metrics that explicitly exist in the candidate's resume.
- Naturally mirror the target role's title, domain, and high-signal keywords where the candidate has verified supporting work (e.g., if the JD focuses on LLM pipelines, evaluation, data contracts, or testable Python, spotlight those verified achievements from the candidate's projects/experience).
- Keep the length tight (2–4 crisp sentences, ~40–65 words) so it fits cleanly inside a 1-page resume without wrapping excessively.
- Use standard ASCII hyphens (-), plain prose (no markdown bold, no bullet lists).
- NEVER invent years of experience, companies, tools, or fake metrics.
- Output raw JSON ONLY: { "tailoredSummary": string, "changeReason": string }.`;

export function buildSummaryRewriterUserPrompt(
  resume: Record<string, unknown>,
  jd: Record<string, unknown>
): string {
  const contact = (resume.contact as Record<string, string> | undefined) ?? {};
  const skills = Array.isArray(resume.skills) ? (resume.skills as string[]).slice(0, 25) : [];
  const exp = Array.isArray(resume.experience)
    ? (resume.experience as Array<Record<string, unknown>>).map((e) => ({
        title: e.title,
        company: e.company,
        bullets: Array.isArray(e.bullets) ? (e.bullets as string[]).slice(0, 3) : [],
      }))
    : [];
  const projects = Array.isArray(resume.projects)
    ? (resume.projects as Array<Record<string, unknown>>).map((p) => ({
        name: p.name,
        bullets: Array.isArray(p.bullets) ? (p.bullets as string[]).slice(0, 3) : [],
      }))
    : [];
  const education = Array.isArray(resume.education)
    ? (resume.education as Array<Record<string, unknown>>).map((e) => ({
        degree: e.degree,
        field: e.field,
        institution: e.institution,
        graduationDate: e.graduationDate,
      }))
    : [];

  return `Tailor the candidate's Professional Summary for this specific target role.

ORIGINAL SUMMARY:
"${typeof resume.summary === "string" ? resume.summary : ""}"

CANDIDATE PROFILE (verified facts only):
- Headline: ${contact.headline ?? ""}
- Skills: ${skills.join(", ")}
- Education: ${JSON.stringify(education)}
- Experience: ${JSON.stringify(exp)}
- Projects: ${JSON.stringify(projects)}

TARGET JOB DESCRIPTION:
- Role: ${jd.jobTitle} at ${jd.company} (${jd.seniorityLevel})
- Key Requirements: ${Array.isArray(jd.requiredSkills) ? (jd.requiredSkills as string[]).slice(0, 8).join("; ") : ""}
- Top Keywords: ${Array.isArray(jd.keywords) ? (jd.keywords as string[]).slice(0, 14).join(", ") : ""}
- Key Responsibilities: ${Array.isArray(jd.responsibilities) ? (jd.responsibilities as string[]).slice(0, 4).join("; ") : ""}

Return ONLY valid JSON: { "tailoredSummary": string, "changeReason": string }.`;
}
