/**
 * Changes to a draft that the server does not have yet, so that reloading the page
 * never loses them. They stay in the tab they were typed in, and only until they are
 * saved, left behind on purpose, or the person signs out.
 */
import type { Id } from "@convex/_generated/dataModel";
import { tabStore } from "@/lib/storage";
import type { EditorForm } from "./form";

/** What was typed, and the revision it was typed on. */
type Unsent = { form: EditorForm; revision: number | null };

const PREFIX = "shoco.unsent.";

export type UnsentStore = ReturnType<typeof unsentStore>;

export function unsentStore(companyId: Id<"companies">, draftKey: string) {
  const name = `${PREFIX}${companyId}.${draftKey}`;
  return {
    read(): Unsent | null {
      try {
        return JSON.parse(tabStore.read(name) ?? "null") as Unsent | null;
      } catch {
        return null;
      }
    },
    write: (unsent: Unsent) => tabStore.write(name, JSON.stringify(unsent)),
    clear: () => tabStore.clear(name),
  };
}

export const forgetUnsent = () => tabStore.clear(PREFIX);
