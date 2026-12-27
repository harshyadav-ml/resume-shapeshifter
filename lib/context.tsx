"use client";

import React, { createContext, useContext, useReducer, ReactNode } from "react";
import {
  AppState,
  AppAction,
  TailoredResume,
  TailoringRun,
} from "@/types";
import { calculateDynamicScore } from "@/lib/scoring";

/** Updates tailoredResume on state and dynamically recalculates tailoredScore. */
function withUpdatedTailoredResume(
  state: AppState,
  updatedTailored: TailoredResume
): AppState {
  const updatedScore = state.tailoringRun
    ? calculateDynamicScore(
        state.tailoringRun.originalScore,
        state.tailoringRun.jdProfile,
        updatedTailored.tailoredExperience,
        state.tailoringRun.resumeProfile.skills,
        updatedTailored.tailoredProjects ?? []
      )
    : null;

  const updatedRun = state.tailoringRun
    ? {
        ...state.tailoringRun,
        tailoredResume: updatedTailored,
        ...(updatedScore ? { tailoredScore: updatedScore } : {}),
      }
    : null;

  return {
    ...state,
    tailoredResume: updatedTailored,
    tailoringRun: updatedRun,
  };
}

// ----------------------------------------------------------
// Initial State
// ----------------------------------------------------------
const initialState: AppState = {
  resume: null,
  jd: null,
  matchScore: null,
  tailoredResume: null,
  gaps: [],
  tailoringRun: null,
  status: "idle",
  errors: [],
  resumeRaw: "",
  jdRaw: "",
};

// ----------------------------------------------------------
// Reducer
// ----------------------------------------------------------
function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "SET_RESUME_RAW":
      return { ...state, resumeRaw: action.payload };

    case "SET_JD_RAW":
      return { ...state, jdRaw: action.payload };

    case "SET_STATUS":
      return {
        ...state,
        status: action.payload,
        ...(action.payload === "parsing" ? { errors: [] } : {}),
      };

    case "SET_RUN": {
      // Support both bare TailoringRun and { run, status, errors } pipeline result
      const payload = action.payload;
      const isPipelineResult = "run" in payload && payload.run !== undefined;
      let run: TailoringRun = isPipelineResult
        ? (payload as { run: TailoringRun }).run
        : (payload as TailoringRun);
      const runStatus = isPipelineResult
        ? (payload as { status?: string }).status
        : undefined;
      const runErrors = isPipelineResult
        ? (payload as { errors?: string[] }).errors
        : undefined;

      // Ensure tailoredScore reflects the applied changes rather than mirroring originalScore
      const hasBulletChanges =
        run.tailoredResume?.tailoredExperience?.some((exp) =>
          exp.bullets.some((b) => b.original !== b.tailored)
        ) ||
        run.tailoredResume?.tailoredProjects?.some((proj) =>
          proj.bullets.some((b) => b.original !== b.tailored)
        );
      if (
        run.originalScore &&
        run.tailoredScore &&
        run.tailoredScore.overallScore <= run.originalScore.overallScore &&
        hasBulletChanges
      ) {
        const dynamicTailoredScore = calculateDynamicScore(
          run.originalScore,
          run.jdProfile,
          run.tailoredResume.tailoredExperience,
          run.resumeProfile?.skills || [],
          run.tailoredResume.tailoredProjects ?? []
        );
        run = {
          ...run,
          tailoredScore: dynamicTailoredScore,
        };
      }

      return {
        ...state,
        tailoringRun: run,
        resume: run.resumeProfile,
        jd: run.jdProfile,
        matchScore: run.originalScore,
        tailoredResume: run.tailoredResume,
        gaps: run.gaps,
        status: runStatus === "partial" ? "partial" : "done",
        errors: runErrors ?? [],
      };
    }

    case "SET_ERRORS":
      return {
        ...state,
        errors: action.payload,
        status:
          action.payload.length === 0
            ? state.tailoringRun
              ? "done"
              : "idle"
            : "error",
      };

    case "CONFIRM_BULLET": {
      if (!state.tailoredResume) return state;
      const updatedExperience = state.tailoredResume.tailoredExperience.map(
        (exp, ei) => {
          if (ei !== action.payload.experienceIndex) return exp;
          return {
            ...exp,
            bullets: exp.bullets.map((bullet, bi) => {
              if (bi !== action.payload.bulletIndex) return bullet;
              return { ...bullet, confirmed: action.payload.confirmed };
            }),
          };
        }
      );
      return withUpdatedTailoredResume(state, {
        ...state.tailoredResume,
        tailoredExperience: updatedExperience,
      });
    }

    case "REVERT_BULLET": {
      if (!state.tailoredResume) return state;
      const updatedExperience = state.tailoredResume.tailoredExperience.map(
        (exp, ei) => {
          if (ei !== action.payload.experienceIndex) return exp;
          return {
            ...exp,
            bullets: exp.bullets.map((bullet, bi) => {
              if (bi !== action.payload.bulletIndex) return bullet;
              return { ...bullet, confirmed: false };
            }),
          };
        }
      );
      return withUpdatedTailoredResume(state, {
        ...state.tailoredResume,
        tailoredExperience: updatedExperience,
      });
    }

    case "EDIT_BULLET": {
      if (!state.tailoredResume) return state;
      const updatedExperience = state.tailoredResume.tailoredExperience.map(
        (exp, ei) => {
          if (ei !== action.payload.experienceIndex) return exp;
          return {
            ...exp,
            bullets: exp.bullets.map((bullet, bi) => {
              if (bi !== action.payload.bulletIndex) return bullet;
              return { ...bullet, tailored: action.payload.tailored, confirmed: true };
            }),
          };
        }
      );
      return withUpdatedTailoredResume(state, {
        ...state.tailoredResume,
        tailoredExperience: updatedExperience,
      });
    }

    case "CONFIRM_PROJECT_BULLET": {
      if (!state.tailoredResume?.tailoredProjects) return state;
      const updatedProjects = state.tailoredResume.tailoredProjects.map(
        (proj, pi) => {
          if (pi !== action.payload.projectIndex) return proj;
          return {
            ...proj,
            bullets: proj.bullets.map((bullet, bi) => {
              if (bi !== action.payload.bulletIndex) return bullet;
              return { ...bullet, confirmed: action.payload.confirmed };
            }),
          };
        }
      );
      return withUpdatedTailoredResume(state, {
        ...state.tailoredResume,
        tailoredProjects: updatedProjects,
      });
    }

    case "EDIT_PROJECT_BULLET": {
      if (!state.tailoredResume?.tailoredProjects) return state;
      const updatedProjects = state.tailoredResume.tailoredProjects.map(
        (proj, pi) => {
          if (pi !== action.payload.projectIndex) return proj;
          return {
            ...proj,
            bullets: proj.bullets.map((bullet, bi) => {
              if (bi !== action.payload.bulletIndex) return bullet;
              return { ...bullet, tailored: action.payload.tailored, confirmed: true };
            }),
          };
        }
      );
      return withUpdatedTailoredResume(state, {
        ...state.tailoredResume,
        tailoredProjects: updatedProjects,
      });
    }

    case "EDIT_SUMMARY": {
      if (!state.tailoredResume) return state;
      return withUpdatedTailoredResume(state, {
        ...state.tailoredResume,
        tailoredSummary: action.payload,
      });
    }

    case "RESET":
      return initialState;

    default:
      return state;
  }
}

// ----------------------------------------------------------
// Context
// ----------------------------------------------------------
interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

// ----------------------------------------------------------
// Provider
// ----------------------------------------------------------
export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

// ----------------------------------------------------------
// Hook
// ----------------------------------------------------------
export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used within AppProvider");
  }
  return ctx;
}

export { AppContext };
