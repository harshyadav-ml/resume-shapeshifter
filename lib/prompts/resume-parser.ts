/**
 * Resume Parser Prompt — extracts structured ResumeProfile from raw text.
 * Server-side only (used in API routes).
 *
 * @version RESUME_PARSER_PROMPT_VERSION
 */

/** Prompt version string — stored in DB run records for auditability. */
export const RESUME_PARSER_PROMPT_VERSION = "v2.3";

/**
 * Maximum characters of resume text to pass to the model.
 * If the input is longer, it is truncated and a warning is logged.
 */
export const RESUME_PARSER_CHAR_LIMIT = 12_000;

export const RESUME_PARSER_SYSTEM_PROMPT = `You are an expert resume parser. Your job is to convert raw resume text into structured JSON while preserving 100% of the candidate's sections, wording, dates, and hyperlinks.

RULES (mandatory):
- NEVER skip or drop Education, Projects, Experience, Skills, or Certifications that exist in the resume text. Extract EVERY entry and EVERY bullet point word-for-word.
- Strip "[link: ...]" metadata markers from bullet prose/titles and place each URL in the corresponding entry's "url" or "links" field instead.
- Extract contact.headline if a role/title appears directly beneath the candidate name (e.g. "AI/ML Intern Candidate", "Software Engineer").
- If a section is missing in the resume text, use [] or "".
- For endDate, use "Present" if currently active.
- Skills must be individual strings, not sentences.
- If the resume organizes skills under named categories (e.g. "Languages & DB", "AI & ML", "Backend & Web", "Tools & DevOps"), populate BOTH flat "skills" AND "skillCategories": [{ "category": string, "items": string[] }]. Otherwise leave skillCategories as [].

EDUCATION SEPARATION RULES (critical):
- EVERY distinct degree, diploma, certificate program, or training cohort in the Education section (especially each block with its own institution name and date range) MUST be its OWN separate object in education[].
- NEVER merge a second program/institution (e.g. "Credit-Linked Program... Daksh Gurukul × Masai School") into the first university's "coursework" field. Keep coursework ONLY on the specific program/degree it belongs to.
- Preserve startDate, graduationDate, location, gpa, coursework, and url on each education entry.

LINK ROUTING RULES (critical):
- contact.linkedin, contact.github, contact.website: ONLY top-of-resume personal profile URLs.
- contact.links: ONLY extra top-of-resume personal header links (e.g. Portfolio, Kaggle, HuggingFace, LeetCode). NEVER put Education, Certificate, Work Experience, or Project URLs into contact.links!
- education[].url: URL attached to a degree/program/institute/certificate inside Education (including Google Drive certificate links).
- projects[].url: URL attached to a project inside Projects (e.g. GitHub repo, live demo, paper).
- experience[].url: URL attached to a company or role inside Experience.
- certificationLinks: [{ "name": string, "url": string }] for URLs attached to standalone Certifications.

EXPERIENCE & PROJECT RULES:
- If the resume has no name header (anonymized), use "Candidate" for contact.name — NEVER "".
- Keep Work Experience / Internships in "experience" and Academic / Personal / Capstone Projects in "projects". Do NOT omit "projects" or merge them into "experience".
- Never leave "company" or "title" empty on experience entries (use "Independent / Self-Directed" / "Independent Project" if missing).

TRUTHFULNESS (non-negotiable):
- Never invent employers, job titles, dates, URLs, or certifications.
- Never add technologies not explicitly stated.

OUTPUT JSON SCHEMA:
{
  "contact": {
    "name": string,
    "headline": string,
    "email": string,
    "phone": string,
    "location": string,
    "linkedin": string,
    "github": string,
    "website": string,
    "links": [{ "label": string, "url": string }]
  },
  "summary": string,
  "skills": string[],
  "skillCategories": [{ "category": string, "items": string[] }],
  "experience": [{ "company": string, "title": string, "startDate": string, "endDate": string, "location": string, "url": string, "bullets": string[] }],
  "projects": [{ "name": string, "description": string, "startDate": string, "endDate": string, "location": string, "url": string, "bullets": string[], "technologies": string[] }],
  "education": [{ "institution": string, "degree": string, "field": string, "startDate": string, "graduationDate": string, "location": string, "gpa": string, "coursework": string, "url": string }],
  "certifications": string[],
  "certificationLinks": [{ "name": string, "url": string }]
}`;

/**
 * Builds the user prompt for the resume parser step.
 *
 * If `resumeText` exceeds `RESUME_PARSER_CHAR_LIMIT`, it is silently truncated
 * here and a warning is emitted so the truncation is visible in server logs.
 *
 * @param resumeText Raw resume text (plain text, CSV, or copy-paste).
 */
export function buildResumeParserUserPrompt(resumeText: string): string {
  let text = resumeText;
  if (resumeText.length > RESUME_PARSER_CHAR_LIMIT) {
    const truncatedBy = resumeText.length - RESUME_PARSER_CHAR_LIMIT;
    console.warn(
      `[resume-parser] Resume text truncated: input was ${resumeText.length} chars, ` +
        `limit is ${RESUME_PARSER_CHAR_LIMIT}. Dropped ${truncatedBy} chars from the end.`
    );
    text = resumeText.slice(0, RESUME_PARSER_CHAR_LIMIT);
  }

  return `Parse the following resume text into structured JSON matching the schema from your instructions.

RESUME TEXT:
---
${text}
---

Return ONLY the JSON object. No markdown, no explanation.`;
}
