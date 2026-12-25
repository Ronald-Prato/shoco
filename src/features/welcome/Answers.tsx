import { createContext, type ReactNode, use, useState } from "react";
import type { IssuerFields } from "@/features/company/IssuerForm";
import { UNSENT_PREFIX } from "@/features/editor/unsent";
import { tabStore } from "@/lib/storage";

type Answers = { issuer: IssuerFields; accepted: boolean };

type AnswersState = {
  /** Null until something is answered. */
  answers: Answers | null;
  setAnswers: (answers: Answers) => void;
  clearAnswers: () => void;
};

/** With this prefix, signing out forgets them too. */
const NAME = `${UNSENT_PREFIX}welcome`;

function readAnswers(): Answers | null {
  try {
    return JSON.parse(tabStore.read(NAME) ?? "null") as Answers | null;
  } catch {
    return null;
  }
}

const AnswersContext = createContext<AnswersState | null>(null);

/** What a new business has answered so far. It survives going back and reloading. */
export function AnswersProvider({ children }: { children: ReactNode }) {
  const [answers, setAnswers] = useState(readAnswers);
  const state: AnswersState = {
    answers,
    setAnswers: (next) => {
      setAnswers(next);
      tabStore.write(NAME, JSON.stringify(next));
    },
    clearAnswers: () => {
      setAnswers(null);
      tabStore.clear(NAME);
    },
  };
  return <AnswersContext value={state}>{children}</AnswersContext>;
}

export function useAnswers(): AnswersState {
  const state = use(AnswersContext);
  if (!state) throw new Error("useAnswers needs an AnswersProvider");
  return state;
}
