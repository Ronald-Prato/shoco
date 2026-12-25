import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { createContext, type ReactNode, useContext } from "react";
import { api } from "@convex/_generated/api";
import { Loading } from "@/ui/Feedback";

export type Company = FunctionReturnType<typeof api.companies.get>;

const CompanyContext = createContext<Company | null>(null);

/** Loads the business once for every screen inside the app. */
export function CompanyProvider({ children }: { children: ReactNode }) {
  const company = useQuery(api.companies.get);
  if (!company) return <Loading fill />;
  return <CompanyContext.Provider value={company}>{children}</CompanyContext.Provider>;
}

export function useCompany(): Company {
  const company = useContext(CompanyContext);
  if (!company) throw new Error("useCompany needs a CompanyProvider");
  return company;
}
