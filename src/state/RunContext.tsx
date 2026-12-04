import { createContext, useContext, useState, type ReactNode } from "react";
import type { EveResult, EveSetup } from "../pages/Experiment/eveAttack";
import type { MethodResult } from "../shared/types";

/** Eve's setup for the last run and her real attack outcomes (null when Eve was off or still running). */
export type RunAttack = { eve: EveSetup; eveResult: EveResult | null };

type RunContextValue = {
  results: MethodResult[] | null;
  setResults: (results: MethodResult[] | null) => void;
  attack: RunAttack | null;
  setAttack: (attack: RunAttack | null) => void;
};

const RunContext = createContext<RunContextValue | null>(null);

export function RunProvider({ children }: { children: ReactNode }) {
  const [results, setResults] = useState<MethodResult[] | null>(null);
  const [attack, setAttack] = useState<RunAttack | null>(null);
  return <RunContext.Provider value={{ results, setResults, attack, setAttack }}>{children}</RunContext.Provider>;
}

export function useRun(): RunContextValue {
  const ctx = useContext(RunContext);
  if (!ctx) throw new Error("useRun must be used inside <RunProvider>");
  return ctx;
}
