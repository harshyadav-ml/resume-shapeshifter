import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  Link,
  Svg,
  Path,
  Rect,
  Circle,
  Polyline,
  Line,
  StyleSheet,
} from "@react-pdf/renderer";
import { TailoringRun, RewrittenBullet } from "@/types";
import { safeText, normalizePdfUrl, formatPdfLinkLabel } from "@/lib/pdf-utils";

const styles = StyleSheet.create({
  page: {
    flexDirection: "column",
    backgroundColor: "#ffffff",
    paddingTop: 22,
    paddingBottom: 20,
    paddingHorizontal: 32,
    fontFamily: "Helvetica",
    color: "#111827",
  },
  header: {
    marginBottom: 6,
  },
  name: {
    fontSize: 18.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    letterSpacing: -0.2,
  },
  headline: {
    fontSize: 10,
    color: "#1f2937",
    marginTop: 1.5,
    marginBottom: 4,
  },
  contactGrid: {
    marginTop: 3,
    gap: 3,
  },
  contactRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 13,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  contactText: {
    fontSize: 8.8,
    color: "#1f2937",
    textDecoration: "none",
  },
  contactLink: {
    fontSize: 8.8,
    color: "#111827",
    textDecoration: "none",
  },
  section: {
    marginTop: 7.5,
  },
  sectionHeader: {
    fontSize: 10.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    borderBottomWidth: 0.75,
    borderBottomColor: "#6b7280",
    paddingBottom: 2,
    marginBottom: 4.5,
  },
  summaryText: {
    fontSize: 9,
    lineHeight: 1.35,
    color: "#1f2937",
  },
  entry: {
    marginBottom: 5,
  },
  entryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  entryLeft: {
    flex: 1,
    paddingRight: 12,
  },
  entryRight: {
    alignItems: "flex-end",
    minWidth: 85,
  },
  entryTitleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 3,
  },
  entryTitleLink: {
    flexDirection: "row",
    alignItems: "center",
    textDecoration: "none",
    color: "#0f172a",
  },
  entryTitleBold: {
    fontSize: 9.2,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  entryInstitutionItalic: {
    fontSize: 9,
    fontFamily: "Helvetica-Oblique",
    color: "#1f2937",
  },
  entryDateText: {
    fontSize: 8.8,
    color: "#111827",
    textAlign: "right",
  },
  entryLocationText: {
    fontSize: 8.6,
    color: "#374151",
    marginTop: 1,
    textAlign: "right",
  },
  courseworkText: {
    fontSize: 8.8,
    lineHeight: 1.32,
    color: "#1f2937",
    marginTop: 1.5,
  },
  skillsSubheading: {
    fontSize: 9.2,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginBottom: 2.5,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 1.8,
    paddingLeft: 4,
  },
  bulletDot: {
    width: 9.5,
    fontSize: 9,
    lineHeight: 1.32,
    color: "#111827",
  },
  bulletText: {
    flex: 1,
    fontSize: 9,
    lineHeight: 1.32,
    color: "#1f2937",
  },
  skillCategoryLabel: {
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
});

/* ── Minimal Crisp SVG Icons (Safe inside @react-pdf/renderer View) ───────── */

function MailIcon() {
  return (
    <Svg width={9} height={9} viewBox="0 0 24 24">
      <Rect
        x="2"
        y="4"
        width="20"
        height="16"
        rx="2"
        stroke="#111827"
        strokeWidth="2"
        fill="none"
      />
      <Polyline
        points="22,6 12,13 2,6"
        stroke="#111827"
        strokeWidth="2"
        fill="none"
      />
    </Svg>
  );
}

function PhoneIcon() {
  return (
    <Svg width={9} height={9} viewBox="0 0 24 24">
      <Path
        d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"
        fill="#111827"
      />
    </Svg>
  );
}

function PinIcon() {
  return (
    <Svg width={9} height={9} viewBox="0 0 24 24">
      <Path
        d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"
        fill="#111827"
      />
      <Circle cx="12" cy="10" r="3" fill="#ffffff" />
    </Svg>
  );
}

function LinkedInIcon() {
  return (
    <Svg width={9} height={9} viewBox="0 0 24 24">
      <Rect x="2" y="2" width="20" height="20" rx="3" fill="#111827" />
      <Line x1="7" y1="10" x2="7" y2="17" stroke="#ffffff" strokeWidth="2.2" />
      <Circle cx="7" cy="6.8" r="1.2" fill="#ffffff" />
      <Path
        d="M11.5 17v-4.2a2.3 2.3 0 0 1 4.6 0V17"
        stroke="#ffffff"
        strokeWidth="2.2"
        fill="none"
      />
      <Line x1="11.5" y1="10" x2="11.5" y2="17" stroke="#ffffff" strokeWidth="2.2" />
    </Svg>
  );
}

function GitHubIcon() {
  return (
    <Svg width={9} height={9} viewBox="0 0 24 24">
      <Path
        d="M12 2C6.48 2 2 6.58 2 12.26c0 4.54 2.87 8.39 6.84 9.75.5.09.68-.22.68-.49 0-.24-.01-1.04-.01-1.89-2.51.47-3.16-.63-3.36-1.21-.11-.3-.6-1.21-1.02-1.45-.35-.19-.85-.66-.01-.68.79-.01 1.35.74 1.54 1.05.9 1.55 2.34 1.11 2.91.85.09-.66.35-1.11.64-1.36-2.22-.26-4.55-1.14-4.55-5.06 0-1.12.39-2.04 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.71 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.93.68 1.88 0 1.36-.01 2.45-.01 2.79 0 .27.18.59.69.49A10.26 10.26 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z"
        fill="#111827"
      />
    </Svg>
  );
}

function GlobeLinkIcon() {
  return (
    <Svg width={9} height={9} viewBox="0 0 24 24">
      <Path
        d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"
        stroke="#111827"
        strokeWidth="2.2"
        fill="none"
      />
      <Path
        d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"
        stroke="#111827"
        strokeWidth="2.2"
        fill="none"
      />
    </Svg>
  );
}

function ExternalLinkIcon() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24" style={{ marginLeft: 3 }}>
      <Path
        d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"
        stroke="#374151"
        strokeWidth="2.2"
        fill="none"
      />
      <Polyline
        points="15,3 21,3 21,9"
        stroke="#374151"
        strokeWidth="2.2"
        fill="none"
      />
      <Line x1="10" y1="14" x2="21" y2="3" stroke="#374151" strokeWidth="2.2" />
    </Svg>
  );
}

function getBulletText(bullet: RewrittenBullet): string {
  const raw =
    bullet.confirmed === false
      ? safeText(bullet.original)
      : safeText(bullet.tailored, safeText(bullet.original));
  // Strip any accidental markdown asterisks so literal ** never leaks into PDF
  return raw.replace(/\*\*/g, "");
}

function formatDegreeLine(degree?: string, field?: string): string {
  const deg = safeText(degree);
  const fld = safeText(field);
  if (deg && fld) {
    return deg.toLowerCase().includes(fld.toLowerCase())
      ? deg
      : `${deg} (${fld})`;
  }
  return deg || fld;
}

export default function TailoredResumePDF({ run }: { run: TailoringRun }) {
  const {
    contact,
    education,
    certifications,
    certificationLinks,
    skillCategories: origSkillCategories,
  } = run.resumeProfile;

  const {
    tailoredSummary,
    tailoredSkills,
    tailoredSkillCategories,
    tailoredExperience,
    tailoredProjects,
  } = run.tailoredResume;

  const expMetaMap = new Map(
    (run.resumeProfile.experience ?? []).map((e) => [
      `${e.company}::${e.title}`,
      {
        startDate: e.startDate,
        endDate: e.endDate,
        location: e.location,
        url: e.url,
      },
    ])
  );

  const skillGroups =
    tailoredSkillCategories && tailoredSkillCategories.length > 0
      ? tailoredSkillCategories
      : origSkillCategories && origSkillCategories.length > 0
      ? origSkillCategories
      : null;

  const flatSkills = (tailoredSkills ?? []).filter(
    (s): s is string => typeof s === "string" && s.trim().length > 0
  );

  const projectItems =
    tailoredProjects && tailoredProjects.length > 0
      ? tailoredProjects.map((p) => ({
          name: p.name,
          url: p.url,
          startDate: p.startDate,
          endDate: p.endDate,
          location: p.location,
          description: p.description,
          bullets: (p.bullets ?? []).map((b) => getBulletText(b)).filter(Boolean),
        }))
      : (run.resumeProfile.projects ?? []).map((p) => ({
          name: p.name,
          url: p.url,
          startDate: p.startDate,
          endDate: p.endDate,
          location: p.location,
          description: p.description,
          bullets: (p.bullets ?? []).map((b) => safeText(b)).filter(Boolean),
        }));

  const linkedinHref = normalizePdfUrl(contact.linkedin);
  const githubHref = normalizePdfUrl(contact.github);
  const websiteHref = normalizePdfUrl(contact.website);
  const extraLinks = (contact.links ?? []).filter((l) => l && l.url);

  const hasRow1 = !!(contact.email || contact.phone || contact.location);
  const hasRow2 = !!(linkedinHref || githubHref || websiteHref || extraLinks.length > 0);

  // Merge certificationLinks and plain certifications without duplicates
  const certEntries: { name: string; url?: string }[] = [];
  const seenCerts = new Set<string>();
  for (const cl of certificationLinks ?? []) {
    if (cl?.name && !seenCerts.has(cl.name.toLowerCase())) {
      seenCerts.add(cl.name.toLowerCase());
      certEntries.push({ name: cl.name, url: cl.url });
    }
  }
  for (const cert of certifications ?? []) {
    if (cert && !seenCerts.has(cert.toLowerCase())) {
      seenCerts.add(cert.toLowerCase());
      certEntries.push({ name: cert });
    }
  }

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* ── Header ─────────────────────────────────────────────── */}
        <View style={styles.header}>
          <Text style={styles.name}>{safeText(contact.name, "Candidate")}</Text>
          {contact.headline ? (
            <Text style={styles.headline}>{safeText(contact.headline)}</Text>
          ) : null}

          <View style={styles.contactGrid}>
            {hasRow1 && (
              <View style={styles.contactRow}>
                {contact.email ? (
                  <View style={styles.contactItem}>
                    <MailIcon />
                    <Link
                      src={`mailto:${safeText(contact.email)}`}
                      style={styles.contactLink}
                    >
                      <Text>{safeText(contact.email)}</Text>
                    </Link>
                  </View>
                ) : null}
                {contact.phone ? (
                  <View style={styles.contactItem}>
                    <PhoneIcon />
                    <Text style={styles.contactText}>{safeText(contact.phone)}</Text>
                  </View>
                ) : null}
                {contact.location ? (
                  <View style={styles.contactItem}>
                    <PinIcon />
                    <Text style={styles.contactText}>{safeText(contact.location)}</Text>
                  </View>
                ) : null}
              </View>
            )}

            {hasRow2 && (
              <View style={styles.contactRow}>
                {linkedinHref ? (
                  <View style={styles.contactItem}>
                    <LinkedInIcon />
                    <Link src={linkedinHref} style={styles.contactLink}>
                      <Text>{formatPdfLinkLabel(contact.linkedin)}</Text>
                    </Link>
                  </View>
                ) : null}
                {githubHref ? (
                  <View style={styles.contactItem}>
                    <GitHubIcon />
                    <Link src={githubHref} style={styles.contactLink}>
                      <Text>{formatPdfLinkLabel(contact.github)}</Text>
                    </Link>
                  </View>
                ) : null}
                {websiteHref ? (
                  <View style={styles.contactItem}>
                    <GlobeLinkIcon />
                    <Link src={websiteHref} style={styles.contactLink}>
                      <Text>{formatPdfLinkLabel(contact.website)}</Text>
                    </Link>
                  </View>
                ) : null}
                {extraLinks.map((lnk, idx) => {
                  const href = normalizePdfUrl(lnk.url);
                  if (!href) return null;
                  return (
                    <View key={idx} style={styles.contactItem}>
                      <GlobeLinkIcon />
                      <Link src={href} style={styles.contactLink}>
                        <Text>{safeText(lnk.label) || formatPdfLinkLabel(lnk.url)}</Text>
                      </Link>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        {/* ── Professional Summary ───────────────────────────────── */}
        {tailoredSummary ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>Professional Summary</Text>
            <Text style={styles.summaryText}>{safeText(tailoredSummary)}</Text>
          </View>
        ) : null}

        {/* ── Education ──────────────────────────────────────────── */}
        {education && education.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>Education</Text>
            {education.map((edu, idx) => {
              const degLine = formatDegreeLine(edu.degree, edu.field);
              const dateRange = [safeText(edu.startDate), safeText(edu.graduationDate)]
                .filter(Boolean)
                .join(" – ");
              const eduUrl = normalizePdfUrl(edu.url);

              return (
                <View key={idx} style={styles.entry}>
                  <View style={styles.entryRow}>
                    <View style={styles.entryLeft}>
                      {edu.coursework ? (
                        <>
                          {degLine ? (
                            <Text style={styles.entryTitleBold}>
                              {degLine}
                              {edu.institution ? "," : ""}
                            </Text>
                          ) : null}
                          {edu.institution ? (
                            eduUrl ? (
                              <Link src={eduUrl} style={styles.entryTitleLink}>
                                <View style={{ flexDirection: "row", alignItems: "center" }}>
                                  <Text style={styles.entryInstitutionItalic}>
                                    {safeText(edu.institution)}
                                  </Text>
                                  <ExternalLinkIcon />
                                </View>
                              </Link>
                            ) : (
                              <Text style={styles.entryInstitutionItalic}>
                                {safeText(edu.institution)}
                              </Text>
                            )
                          ) : null}
                        </>
                      ) : (
                        <View style={styles.entryTitleRow}>
                          <Text>
                            {degLine ? (
                              <Text style={styles.entryTitleBold}>
                                {degLine}
                                {edu.institution ? ", " : ""}
                              </Text>
                            ) : null}
                            {edu.institution ? (
                              <Text style={styles.entryInstitutionItalic}>
                                {safeText(edu.institution)}
                              </Text>
                            ) : null}
                          </Text>
                          {eduUrl ? (
                            <Link src={eduUrl} style={styles.entryTitleLink}>
                              <View style={{ flexDirection: "row", alignItems: "center" }}>
                                <ExternalLinkIcon />
                              </View>
                            </Link>
                          ) : null}
                        </View>
                      )}

                      {edu.coursework ? (
                        <Text style={styles.courseworkText}>{safeText(edu.coursework)}</Text>
                      ) : null}
                      {edu.gpa ? (
                        <Text style={styles.courseworkText}>GPA: {safeText(edu.gpa)}</Text>
                      ) : null}
                    </View>

                    {(dateRange || edu.location) && (
                      <View style={styles.entryRight}>
                        {dateRange ? (
                          <Text style={styles.entryDateText}>{dateRange}</Text>
                        ) : null}
                        {edu.location ? (
                          <Text style={styles.entryLocationText}>
                            {safeText(edu.location)}
                          </Text>
                        ) : null}
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* ── Skills ─────────────────────────────────────────────── */}
        {(skillGroups || flatSkills.length > 0) && (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>Skills</Text>
            {skillGroups ? (
              <View>
                <Text style={styles.skillsSubheading}>Technical Skills</Text>
                {skillGroups.map((group, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>
                      <Text style={styles.skillCategoryLabel}>
                        {safeText(group.category)}:{" "}
                      </Text>
                      {group.items.filter(Boolean).join(", ")}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>
                  <Text style={styles.skillCategoryLabel}>Technical Skills: </Text>
                  {flatSkills.join(", ")}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* ── Experience ─────────────────────────────────────────── */}
        {tailoredExperience && tailoredExperience.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>Experience</Text>
            {tailoredExperience.map((exp, idx) => {
              const meta = expMetaMap.get(`${exp.company}::${exp.title}`);
              const dateRange = meta
                ? [safeText(meta.startDate), safeText(meta.endDate)]
                    .filter(Boolean)
                    .join(" – ")
                : "";
              const location = safeText(exp.location ?? meta?.location);
              const expUrl = normalizePdfUrl(exp.url ?? meta?.url);

              return (
                <View key={idx} style={styles.entry}>
                  <View style={styles.entryRow}>
                    <View style={styles.entryLeft}>
                      {expUrl ? (
                        <Link src={expUrl} style={styles.entryTitleLink}>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              flexWrap: "wrap",
                            }}
                          >
                            <Text style={styles.entryTitleBold}>
                              {safeText(exp.title)}
                              {exp.company ? " — " : ""}
                            </Text>
                            {exp.company ? (
                              <Text style={styles.entryInstitutionItalic}>
                                {safeText(exp.company)}
                              </Text>
                            ) : null}
                            <ExternalLinkIcon />
                          </View>
                        </Link>
                      ) : (
                        <Text>
                          <Text style={styles.entryTitleBold}>
                            {safeText(exp.title)}
                            {exp.company ? " — " : ""}
                          </Text>
                          {exp.company ? (
                            <Text style={styles.entryInstitutionItalic}>
                              {safeText(exp.company)}
                            </Text>
                          ) : null}
                        </Text>
                      )}
                    </View>

                    {(dateRange || location) && (
                      <View style={styles.entryRight}>
                        {dateRange ? (
                          <Text style={styles.entryDateText}>{dateRange}</Text>
                        ) : null}
                        {location ? (
                          <Text style={styles.entryLocationText}>{location}</Text>
                        ) : null}
                      </View>
                    )}
                  </View>

                  <View style={{ marginTop: 2.5 }}>
                    {(exp.bullets ?? []).map((bullet, bIdx) => (
                      <View key={bIdx} style={styles.bulletRow}>
                        <Text style={styles.bulletDot}>•</Text>
                        <Text style={styles.bulletText}>{getBulletText(bullet)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* ── Projects ───────────────────────────────────────────── */}
        {projectItems.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>Projects</Text>
            {projectItems.map((proj, idx) => {
              const dateRange = [safeText(proj.startDate), safeText(proj.endDate)]
                .filter(Boolean)
                .join(" – ");
              const projUrl = normalizePdfUrl(proj.url);

              return (
                <View key={idx} style={styles.entry}>
                  <View style={styles.entryRow}>
                    <View style={styles.entryLeft}>
                      {projUrl ? (
                        <Link src={projUrl} style={styles.entryTitleLink}>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              flexWrap: "wrap",
                            }}
                          >
                            <Text style={styles.entryTitleBold}>{safeText(proj.name)}</Text>
                            <ExternalLinkIcon />
                          </View>
                        </Link>
                      ) : (
                        <Text style={styles.entryTitleBold}>{safeText(proj.name)}</Text>
                      )}
                    </View>

                    {(dateRange || proj.location) && (
                      <View style={styles.entryRight}>
                        {dateRange ? (
                          <Text style={styles.entryDateText}>{dateRange}</Text>
                        ) : null}
                        {proj.location ? (
                          <Text style={styles.entryLocationText}>
                            {safeText(proj.location)}
                          </Text>
                        ) : null}
                      </View>
                    )}
                  </View>

                  {proj.description && proj.bullets.length === 0 ? (
                    <Text style={styles.courseworkText}>{safeText(proj.description)}</Text>
                  ) : null}

                  <View style={{ marginTop: 2.5 }}>
                    {proj.bullets.map((text, bIdx) => (
                      <View key={bIdx} style={styles.bulletRow}>
                        <Text style={styles.bulletDot}>•</Text>
                        <Text style={styles.bulletText}>{text}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* ── Certifications ─────────────────────────────────────── */}
        {certEntries.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>Certifications</Text>
            {certEntries.map((cert, idx) => {
              const certHref = normalizePdfUrl(cert.url);
              return (
                <View key={idx} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>•</Text>
                  {certHref ? (
                    <Link src={certHref} style={styles.contactLink}>
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Text style={{ fontSize: 9.2, color: "#111827" }}>
                          {safeText(cert.name)}
                        </Text>
                        <ExternalLinkIcon />
                      </View>
                    </Link>
                  ) : (
                    <Text style={styles.bulletText}>{safeText(cert.name)}</Text>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </Page>
    </Document>
  );
}
