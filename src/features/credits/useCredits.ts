import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { FEW_CREDITS } from "@shared/credits";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";

/** What is left for voice notes. It changes on screen once a note is charged, not before. */
export function useCredits() {
  const credits = useQuery(api.credits.get);
  if (!credits) return undefined;
  const { left: free, held } = credits;
  const left = free + held;
  return { ...credits, left, free, few: left <= FEW_CREDITS };
}
export type Credits = NonNullable<ReturnType<typeof useCredits>>;

export function useAskForCredits(): [ask: () => void, asking: boolean] {
  const request = useMutation(api.credits.request);
  return useTask(async () => {
    await request();
  });
}
