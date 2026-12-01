import { createContext, useContext, useState, type ReactNode } from "react";
import type { MethodResult } from "../shared/types";

type RunContextValue = {
  results: MethodResult[] | null;
  setResults: (results: MethodResult[] | null) => void;
};

const RunContext = createContext<RunContextValue | null>(null);

export function RunProvider({ children }: { children: ReactNode }) {
  const [results, setResults] = useState<MethodResult[] | null>(null);
  return <RunContext.Provider value={{ results, setResults }}>{children}</RunContext.Provider>;
}

export function useRun(): RunContextValue {
  const ctx = useContext(RunContext);
  if (!ctx) throw new Error("useRun must be used inside <RunProvider>");
  return ctx;
}
