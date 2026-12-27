"use client";

import { useState } from "react";
import { TailoredExperienceEntry, TailoredProjectEntry } from "@/types";
import BulletCard from "./BulletCard";
import { Building2, FolderGit2, ExternalLink, ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";
import { cn, normalizeExternalUrl } from "@/lib/utils";
import { useAppContext } from "@/lib/context";

interface SideBySideDiffProps {
  experience: TailoredExperienceEntry[];
  projects?: TailoredProjectEntry[];
  className?: string;
}

type ConfidenceFilter = "all" | "high" | "risks";

export default function SideBySideDiff({
  experience,
  projects = [],
  className,
}: SideBySideDiffProps) {
  const { dispatch } = useAppContext();
  const [filter, setFilter] = useState<ConfidenceFilter>("all");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleCollapse = (key: string) =>
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleConfirmExp = (ei: number, bi: number, confirmed: boolean) => {
    dispatch({
      type: "CONFIRM_BULLET",
      payload: { experienceIndex: ei, bulletIndex: bi, confirmed },
    });
  };

  const handleEditExp = (ei: number, bi: number, tailored: string) => {
    dispatch({
      type: "EDIT_BULLET",
      payload: { experienceIndex: ei, bulletIndex: bi, tailored },
    });
  };

  const handleConfirmProj = (pi: number, bi: number, confirmed: boolean) => {
    dispatch({
      type: "CONFIRM_PROJECT_BULLET",
      payload: { projectIndex: pi, bulletIndex: bi, confirmed },
    });
  };

  const handleEditProj = (pi: number, bi: number, tailored: string) => {
    dispatch({
      type: "EDIT_PROJECT_BULLET",
      payload: { projectIndex: pi, bulletIndex: bi, tailored },
    });
  };

  const filterBullets = <T extends { confidence: string; riskFlag?: string }>(bullets: T[]) =>
    bullets
      .map((bullet, originalIndex) => ({ bullet, originalIndex }))
      .filter(({ bullet: b }) => {
        if (filter === "high") return b.confidence === "high";
        if (filter === "risks") return !!b.riskFlag;
        return true;
      });

  const filteredExperience = experience.map((exp, ei) => ({
    kind: "exp" as const,
    groupIndex: ei,
    collapseKey: `exp-${ei}`,
    heading: exp.company,
    subheading: exp.title,
    url: exp.url,
    bullets: filterBullets(exp.bullets),
  }));

  const filteredProjects = projects.map((proj, pi) => ({
    kind: "proj" as const,
    groupIndex: pi,
    collapseKey: `proj-${pi}`,
    heading: proj.name,
    subheading:
      proj.startDate || proj.endDate
        ? [proj.startDate, proj.endDate].filter(Boolean).join(" – ")
        : "Project",
    url: proj.url,
    bullets: filterBullets(proj.bullets),
  }));

  const allGroups = [...filteredExperience, ...filteredProjects];

  const allBulletsFlat = [
    ...experience.flatMap((exp) => exp.bullets),
    ...projects.flatMap((proj) => proj.bullets),
  ];
  const totalRisks = allBulletsFlat.filter((b) => !!b.riskFlag).length;
  const totalChanged = allBulletsFlat.filter((b) => b.original !== b.tailored).length;

  return (
    <div className={cn("space-y-4", className)}>
      {/* ── Filter Tabs Bar ───────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-800/80 pb-3.5">
        {/* Count Badge Tabs */}
        <div className="flex items-center space-x-2.5">
          <span className="px-3 py-1 rounded-full text-xs sm:text-sm font-medium bg-[#1c1f28] text-white border border-gray-700/80 shadow-sm flex items-center space-x-1.5 font-mono">
            <span>{totalChanged} bullets changed</span>
          </span>
          {totalRisks > 0 && (
            <span className="px-3 py-1 rounded-full text-xs sm:text-sm font-medium bg-amber-950/40 text-amber-300 border border-amber-900/60 flex items-center space-x-1.5 font-mono">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>{totalRisks} risk flag{totalRisks > 1 ? "s" : ""}</span>
            </span>
          )}
        </div>

        {/* Filter Selector */}
        <div className="flex items-center space-x-1 text-xs sm:text-sm">
          <span className="text-zinc-400 mr-2 font-mono text-xs font-medium">Show:</span>
          {(["all", "high", "risks"] as ConfidenceFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              id={`filter-${f}`}
              onClick={() => setFilter(f)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-mono font-medium transition-all",
                filter === f
                  ? "bg-white text-gray-950 font-bold"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              {f === "all" ? "All" : f === "high" ? "High only" : "Risks only"}
            </button>
          ))}
        </div>
      </div>

      {/* ── Experience & Project Groups ───────────────────────────── */}
      <div className="space-y-5">
        {allGroups.map((group) => {
          if (group.bullets.length === 0) return null;
          const isCollapsed = collapsed[group.collapseKey];
          const Icon = group.kind === "exp" ? Building2 : FolderGit2;
          const onConfirm = group.kind === "exp" ? handleConfirmExp : handleConfirmProj;
          const onEdit = group.kind === "exp" ? handleEditExp : handleEditProj;
          const href = normalizeExternalUrl(group.url);

          return (
            <div key={group.collapseKey} className="space-y-3">
              {/* Accordion Header */}
              <div className="flex items-center justify-between gap-2 py-1.5">
                <button
                  type="button"
                  onClick={() => toggleCollapse(group.collapseKey)}
                  className="flex-1 flex items-center justify-between text-zinc-300 hover:text-white transition-colors group text-left min-w-0"
                  aria-expanded={!isCollapsed}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div className="w-7 h-7 rounded bg-[#1a1c24] flex items-center justify-center border border-gray-800 text-zinc-400 group-hover:text-white group-hover:border-gray-700 transition-colors shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="text-left truncate">
                      <span className="text-white font-semibold text-sm sm:text-base">
                        {group.heading}
                      </span>
                      {group.subheading && (
                        <span className="text-zinc-400 ml-2 text-xs sm:text-sm">
                          {group.subheading}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 text-xs font-mono font-medium text-zinc-300 shrink-0 ml-2">
                    <span>{group.bullets.length} bullet{group.bullets.length > 1 ? "s" : ""}</span>
                    {isCollapsed ? (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    )}
                  </div>
                </button>

                {href && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={href}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono text-[#41F0B1] bg-[#41F0B1]/10 border border-[#41F0B1]/25 hover:bg-[#41F0B1]/20 transition-colors shrink-0"
                  >
                    <span>Link</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {/* Bullet Cards */}
              {!isCollapsed && (
                <div className="space-y-3">
                  {group.bullets.map(({ bullet, originalIndex }) => (
                    <BulletCard
                      key={`${group.collapseKey}-${originalIndex}`}
                      bullet={bullet}
                      experienceIndex={group.groupIndex}
                      bulletIndex={originalIndex}
                      onConfirm={onConfirm}
                      onEdit={onEdit}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
